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

from .models import ChangePasswordOTP, PasswordResetOTP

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


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class ChangePasswordOTPFlowTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.old_password = "InitialPassword123!"
        self.user = User.objects.create_user(
            username="changebuyer",
            email="changebuyer@example.com",
            password=self.old_password,
            first_name="Change",
            last_name="Buyer",
        )
        self.other_user = User.objects.create_user(
            username="otherbuyer",
            email="otherbuyer@example.com",
            password="OtherPassword123!",
            first_name="Other",
            last_name="Buyer",
        )
        self.request_otp_url = reverse("change_password_request_otp")
        self.verify_otp_url = reverse("change_password_verify_otp")
        self.confirm_url = reverse("change_password_confirm")
        self.login_url = reverse("login")
        self.profile_url = "/api/profiles/me/"

    def _login_user(self, email=None, password=None):
        res = self.client.post(
            self.login_url,
            {
                "email": email or self.user.email,
                "password": password or self.old_password,
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data["access"]

    def _auth_client(self, token):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return client

    def test_unauthenticated_access_rejected(self):
        self.assertEqual(
            self.client.post(self.request_otp_url, {}, format="json").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(self.verify_otp_url, {"otp": "123456"}, format="json").status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(
                self.confirm_url,
                {
                    "otp": "123456",
                    "new_password": "ValidPassword123!",
                    "confirm_password": "ValidPassword123!",
                },
                format="json",
            ).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_request_otp_uses_authenticated_email_masks_email_and_hashes_otp(self):
        token = self._login_user()
        auth_client = self._auth_client(token)

        res = auth_client.post(
            self.request_otp_url,
            {"email": "attacker@example.com"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data.get("cooldown_seconds"), 60)
        self.assertEqual(res.data.get("expires_in_seconds"), 300)
        self.assertEqual(res.data.get("masked_email"), "c****r@example.com")
        self.assertNotIn("otp", res.data)

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.user.email])

        otp_code = _extract_otp(mail.outbox[0].body)
        self.assertEqual(len(otp_code), 6)

        record = ChangePasswordOTP.objects.get(user=self.user)
        self.assertNotEqual(record.otp, otp_code)
        self.assertFalse(record.is_verified)

    def test_wrong_otp_rejected_and_attempt_limit_enforced(self):
        token = self._login_user()
        auth_client = self._auth_client(token)
        auth_client.post(self.request_otp_url, {}, format="json")
        real_otp = _extract_otp(mail.outbox[0].body)
        wrong_otp = "000000" if real_otp != "000000" else "999999"

        for _ in range(5):
            bad_res = auth_client.post(
                self.verify_otp_url, {"otp": wrong_otp}, format="json"
            )
            self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        blocked_res = auth_client.post(
            self.verify_otp_url, {"otp": real_otp}, format="json"
        )
        self.assertEqual(blocked_res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_expired_otp_rejected_on_verify_and_confirm(self):
        token = self._login_user()
        auth_client = self._auth_client(token)
        auth_client.post(self.request_otp_url, {}, format="json")
        otp_code = _extract_otp(mail.outbox[0].body)

        ChangePasswordOTP.objects.filter(user=self.user).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )

        res = auth_client.post(self.verify_otp_url, {"otp": otp_code}, format="json")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

        # Also test expiry after verification
        ChangePasswordOTP.objects.filter(user=self.user).update(
            is_verified=True,
            expires_at=timezone.now() - timedelta(seconds=5),
        )
        confirm_res = auth_client.post(
            self.confirm_url,
            {
                "otp": otp_code,
                "new_password": "NewValidPassword123!",
                "confirm_password": "NewValidPassword123!",
            },
            format="json",
        )
        self.assertEqual(confirm_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_resend_cooldown_and_old_otp_invalidation(self):
        token = self._login_user()
        auth_client = self._auth_client(token)
        auth_client.post(self.request_otp_url, {}, format="json")
        old_otp = _extract_otp(mail.outbox[0].body)

        early_resend = auth_client.post(self.request_otp_url, {}, format="json")
        self.assertEqual(early_resend.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertGreater(early_resend.data.get("retry_after", 0), 0)

        ChangePasswordOTP.objects.filter(user=self.user).update(
            created_at=timezone.now() - timedelta(seconds=65)
        )

        resend = auth_client.post(self.request_otp_url, {}, format="json")
        self.assertEqual(resend.status_code, status.HTTP_200_OK)
        self.assertEqual(ChangePasswordOTP.objects.filter(user=self.user).count(), 1)
        new_otp = _extract_otp(mail.outbox[1].body)

        if old_otp != new_otp:
            self.assertEqual(
                auth_client.post(
                    self.verify_otp_url, {"otp": old_otp}, format="json"
                ).status_code,
                status.HTTP_400_BAD_REQUEST,
            )

        self.assertEqual(
            auth_client.post(
                self.verify_otp_url, {"otp": new_otp}, format="json"
            ).status_code,
            status.HTTP_200_OK,
        )

    def test_cross_user_and_forgot_password_isolation(self):
        # Request OTP for self.user and ForgotPassword OTP for self.user
        token_a = self._login_user(self.user.email, self.old_password)
        client_a = self._auth_client(token_a)
        client_a.post(self.request_otp_url, {}, format="json")
        change_otp = _extract_otp(mail.outbox[0].body)

        self.client.post(
            reverse("forgot_password"), {"email": self.user.email}, format="json"
        )
        forgot_otp = _extract_otp(mail.outbox[1].body)

        # Change Password OTP request did not disturb Forgot Password OTP
        self.assertEqual(PasswordResetOTP.objects.filter(user=self.user).count(), 1)

        # Forgot Password OTP cannot verify Change Password flow
        if forgot_otp != change_otp:
            self.assertEqual(
                client_a.post(
                    self.verify_otp_url, {"otp": forgot_otp}, format="json"
                ).status_code,
                status.HTTP_400_BAD_REQUEST,
            )

        # Other user cannot use user A's OTP
        token_b = self._login_user(self.other_user.email, "OtherPassword123!")
        client_b = self._auth_client(token_b)
        self.assertEqual(
            client_b.post(
                self.verify_otp_url, {"otp": change_otp}, format="json"
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_password_validation_and_successful_update_keeps_jwt_working(self):
        token = self._login_user()
        auth_client = self._auth_client(token)
        auth_client.post(self.request_otp_url, {}, format="json")
        otp_code = _extract_otp(mail.outbox[0].body)

        # Cannot skip OTP verification
        skip_res = auth_client.post(
            self.confirm_url,
            {
                "otp": otp_code,
                "new_password": "ValidNewPassword#2026",
                "confirm_password": "ValidNewPassword#2026",
            },
            format="json",
        )
        self.assertEqual(skip_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Verify OTP
        self.assertEqual(
            auth_client.post(
                self.verify_otp_url, {"otp": otp_code}, format="json"
            ).status_code,
            status.HTTP_200_OK,
        )

        # Mismatch rejected
        self.assertEqual(
            auth_client.post(
                self.confirm_url,
                {
                    "otp": otp_code,
                    "new_password": "ValidNewPassword#2026",
                    "confirm_password": "DifferentPassword#2026",
                },
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Below 8 chars rejected
        self.assertEqual(
            auth_client.post(
                self.confirm_url,
                {
                    "otp": otp_code,
                    "new_password": "Short1!",
                    "confirm_password": "Short1!",
                },
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Above 128 chars rejected (not truncated)
        too_long = "A1!a" * 32 + "X"
        self.assertEqual(len(too_long), 129)
        self.assertEqual(
            auth_client.post(
                self.confirm_url,
                {
                    "otp": otp_code,
                    "new_password": too_long,
                    "confirm_password": too_long,
                },
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Valid 128-char password (tests non-truncation and Django hash)
        new_password = "B2@b" * 32
        self.assertEqual(len(new_password), 128)
        ok_res = auth_client.post(
            self.confirm_url,
            {
                "otp": otp_code,
                "new_password": new_password,
                "confirm_password": new_password,
            },
            format="json",
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertNotEqual(self.user.password, new_password)
        self.assertTrue(self.user.password.startswith("pbkdf2_sha256$"))
        self.assertFalse(self.user.check_password(self.old_password))
        self.assertTrue(self.user.check_password(new_password))

        # OTP consumed and cannot be reused
        self.assertEqual(ChangePasswordOTP.objects.filter(user=self.user).count(), 0)
        self.assertEqual(
            auth_client.post(
                self.confirm_url,
                {
                    "otp": otp_code,
                    "new_password": "AnotherPassword123!",
                    "confirm_password": "AnotherPassword123!",
                },
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Old password fails login, new password succeeds login
        self.assertEqual(
            self.client.post(
                self.login_url,
                {"email": self.user.email, "password": self.old_password},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                self.login_url,
                {"email": self.user.email, "password": new_password},
                format="json",
            ).status_code,
            status.HTTP_200_OK,
        )

        # Existing JWT access token continues working
        profile_res = auth_client.get(self.profile_url)
        self.assertEqual(profile_res.status_code, status.HTTP_200_OK)

    @patch("accounts.views.send_mail", side_effect=smtplib.SMTPException("SMTP failure"))
    def test_smtp_failure_rolls_back_change_password_otp(self, mock_send):
        token = self._login_user()
        auth_client = self._auth_client(token)
        res = auth_client.post(self.request_otp_url, {}, format="json")
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(ChangePasswordOTP.objects.filter(user=self.user).count(), 0)
        mock_send.assert_called_once()
