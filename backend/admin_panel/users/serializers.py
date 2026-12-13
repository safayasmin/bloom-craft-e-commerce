
from rest_framework import serializers

from accounts.models import User


class AdminUserSerializer(serializers.ModelSerializer):

    role = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    fullName = serializers.SerializerMethodField()

    class Meta:
        model = User

        fields = [
            'id',
            'username',
            'email',
            'role',
            'status',
            'fullName',
            'is_active',
        ]

        read_only_fields = fields

    def get_role(self, obj):
        if obj.is_staff or obj.is_superuser:
            return 'admin'

        return 'user'

    def get_status(self, obj):
        if obj.is_active:
            return 'active'

        return 'Blocked'

    def get_fullName(self, obj):
        return obj.get_full_name().strip() or obj.username


class AdminUserStatusSerializer(serializers.Serializer):

    is_active = serializers.BooleanField()

    def validate(self, attrs):
        unexpected_fields = set(
            self.initial_data.keys()
        ) - {'is_active'}

        if unexpected_fields:
            raise serializers.ValidationError(
                {
                    field: 'This field cannot be updated.'
                    for field in sorted(unexpected_fields)
                }
            )

        return attrs
