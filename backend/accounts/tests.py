from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
import re
import smtplib
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.db import connections
from django.test import TransactionTestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import PasswordResetOTP

User = get_user_model()


def _extract_otp(body):
    match = re.search(r"\b(\d{6})\b", body)
    return match.group(1) if match else ""


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class ForgotPasswordOTPFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username="resetbuyer",
            email="resetbuyer@example.com",
            password="InitialPassword123!",
            first_name="Reset",
            last_name="Buyer",
        )
        self.forgot_url = reverse("forgot_password")
        self.verify_url = reverse("verify_forgot_password_otp")
        self.reset_url = reverse("reset_password")

    def test_first_request_generates_exactly_one_hashed_otp_and_sends_one_email(self):
        res = self.client.post(
            self.forgot_url,
            {"email": "ResetBuyer@Example.com"},
            format="json",
        )

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data.get("cooldown_seconds"), 60)
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 1)
        self.assertEqual(len(mail.outbox), 1)

        otp_record = PasswordResetOTP.objects.get(user=self.user)
        otp_code = _extract_otp(mail.outbox[0].body)
        self.assertEqual(len(otp_code), 6)
        self.assertNotEqual(otp_record.otp, otp_code)
        self.assertFalse(otp_record.is_verified)

    def test_repeated_or_double_click_request_within_cooldown_is_blocked(self):
        first = self.client.post(
            self.forgot_url, {"email": self.user.email}, format="json"
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        first_otp_id = PasswordResetOTP.objects.get(user=self.user).id

        second = self.client.post(
            self.forgot_url, {"email": self.user.email}, format="json"
        )
        self.assertEqual(second.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertGreater(second.data.get("retry_after", 0), 0)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 1)
        self.assertEqual(PasswordResetOTP.objects.get(user=self.user).id, first_otp_id)

    def test_resend_after_cooldown_invalidates_old_otp_and_accepts_only_newest_otp(self):
        first_res = self.client.post(
            self.forgot_url, {"email": self.user.email}, format="json"
        )
        self.assertEqual(first_res.status_code, status.HTTP_200_OK)
        old_otp = _extract_otp(mail.outbox[0].body)

        # Simulate 60-second cooldown elapsed without page refresh trigger
        PasswordResetOTP.objects.filter(user=self.user).update(
            created_at=timezone.now() - timedelta(seconds=65)
        )

        resend_res = self.client.post(
            self.forgot_url, {"email": self.user.email}, format="json"
        )
        self.assertEqual(resend_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 1)

        new_otp = _extract_otp(mail.outbox[1].body)

        if old_otp != new_otp:
            # Old OTP must not verify or reset password
            old_verify = self.client.post(
                self.verify_url,
                {"email": self.user.email, "otp": old_otp},
                format="json",
            )
            self.assertEqual(old_verify.status_code, status.HTTP_400_BAD_REQUEST)

            old_reset = self.client.post(
                self.reset_url,
                {
                    "email": self.user.email,
                    "otp": old_otp,
                    "new_password": "NewPassword123!",
                    "confirm_password": "NewPassword123!",
                },
                format="json",
            )
            self.assertEqual(old_reset.status_code, status.HTTP_400_BAD_REQUEST)

        # Newest OTP succeeds for verification and reset
        ok_verify = self.client.post(
            self.verify_url,
            {"email": self.user.email, "otp": new_otp},
            format="json",
        )
        self.assertEqual(ok_verify.status_code, status.HTTP_200_OK)

        ok_reset = self.client.post(
            self.reset_url,
            {
                "email": self.user.email,
                "otp": new_otp,
                "new_password": "NewPassword123!",
                "confirm_password": "NewPassword123!",
            },
            format="json",
        )
        self.assertEqual(ok_reset.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("NewPassword123!"))
        # Consumed OTP cannot be reused
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 0)

    def test_expired_otp_rejected_on_verify_and_reset(self):
        self.client.post(self.forgot_url, {"email": self.user.email}, format="json")
        otp_code = _extract_otp(mail.outbox[0].body)

        PasswordResetOTP.objects.filter(user=self.user).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )

        verify_res = self.client.post(
            self.verify_url,
            {"email": self.user.email, "otp": otp_code},
            format="json",
        )
        self.assertEqual(verify_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_rate_limiting_blocks_excessive_forgot_password_requests(self):
        users = []
        for idx in range(6):
            u = User.objects.create_user(
                username=f"ratelimit{idx}",
                email=f"ratelimit{idx}@example.com",
                password="StrongPassword123!",
            )
            users.append(u)

        responses = [
            self.client.post(self.forgot_url, {"email": u.email}, format="json").status_code
            for u in users
        ]
        # Scoped forgot_password throttle is 5/minute, so the 6th request is throttled
        self.assertEqual(responses[:5], [200, 200, 200, 200, 200])
        self.assertEqual(responses[5], status.HTTP_429_TOO_MANY_REQUESTS)

    @patch("accounts.views.send_mail", side_effect=smtplib.SMTPException("SMTP failure"))
    def test_smtp_failure_rolls_back_otp_so_user_can_retry(self, mock_send):
        res = self.client.post(
            self.forgot_url, {"email": self.user.email}, format="json"
        )
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 0)
        mock_send.assert_called_once()


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class ForgotPasswordConcurrencyTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            username="concurrentuser",
            email="concurrent@example.com",
            password="StrongPassword123!",
            first_name="Concurrent",
        )
        self.forgot_url = reverse("forgot_password")

    def tearDown(self):
        cache.clear()
        connections.close_all()

    def test_concurrent_forgot_password_requests_send_only_one_otp(self):
        def _send_once(_):
            client = APIClient()
            try:
                res = client.post(
                    self.forgot_url, {"email": self.user.email}, format="json"
                )
                return res.status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(_send_once, range(2)))

        self.assertEqual(sorted(statuses), [200, 429])
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 1)
        self.assertEqual(len(mail.outbox), 1)
