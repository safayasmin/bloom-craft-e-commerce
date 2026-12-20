
from rest_framework import serializers
from .models import User
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth.password_validation import validate_password



class RegisterSerializer(serializers.ModelSerializer):

    full_name = serializers.CharField(
        write_only=True,
        required=True,
        max_length=20
    )

    password = serializers.CharField(
        write_only=True,
        min_length=8
    )

    confirm_password = serializers.CharField(
        write_only=True
    )

    def validate_username(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Username is required."
            )

        if value.isdigit():
            raise serializers.ValidationError(
                "username cannot contain only numbers."
            )

        if not value[0].isalpha():
            raise serializers.ValidationError(
                "Username must start with a letter."
            )

        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        username = attrs.get('username', '').strip()
        full_name = attrs.get('full_name', '').strip()

        if username.casefold() == full_name.casefold():
            raise serializers.ValidationError({
                'username': 'Username and full name cannot be the same.'
            })

        if attrs['password'] != attrs['confirm_password']:
            raise serializers.ValidationError({
                'confirm_password': 'Passwords do not match.'
            })

        return attrs

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'full_name',
            'email',
            'password',
            'confirm_password'
        ]

        extra_kwargs = {
        'username': {
            'max_length': 20
        }
    }

    def create(self, validated_data):
        validated_data.pop('confirm_password')
        full_name = validated_data.pop('full_name')

        name_parts = full_name.split(maxsplit=1)

        validated_data['first_name'] = name_parts[0]
        validated_data['last_name'] = (
            name_parts[1] if len(name_parts) > 1 else ''
        )

        user = User.objects.create_user(**validated_data)

        return user


class LoginSerializer(serializers.Serializer):

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):

        email = attrs.get('email')
        password = attrs.get('password')

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            raise serializers.ValidationError(
                "Invalid email or password"
            )

        if not user.check_password(password):
            raise serializers.ValidationError(
                "Invalid email or password"
            )

        if not user.is_active:
            raise serializers.ValidationError(
                "Your account has been blocked. Please contact support."
            )

        # if not user.is_email_verified:
        #     raise serializers.ValidationError(
        #         "Please verify your email before logging in."
        #     )

        refresh = RefreshToken.for_user(user)

        return {
            'id': user.id,
            'email': user.email,
            'username': user.username,
            'refresh': str(refresh),
            'access': str(refresh.access_token)
        }




class LogoutSerializer(serializers.Serializer):

    refresh = serializers.CharField()

    def validate(self, attrs):

        self.token = attrs['refresh']

        return attrs

    def save(self, **kwargs):

        token = RefreshToken(self.token)
        token.blacklist()

class ForgotPasswordSerializer(serializers.Serializer):

    email = serializers.EmailField()

    def validate_email(self, value):
        normalized = value.strip().lower()

        if not User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError(
                "No account found with this email"
            )

        return normalized