
from django.db import transaction
from rest_framework import serializers

from .models import Address


class AddressSerializer(serializers.ModelSerializer):

    class Meta:
        model = Address
        fields = [
            'id',
            'full_name',
            'phone',
            'house_name',
            'street',
            'city',
            'state',
            'pincode',
            'country',
            'is_default',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    @transaction.atomic
    def create(self, validated_data):

        user = validated_data['user']

        is_first_address = not Address.objects.filter(
            user=user
        ).exists()

        make_default = (
            is_first_address or validated_data.get('is_default', False)
        )

        if make_default:
            Address.objects.filter(
                user=user,
                is_default=True
            ).update(is_default=False)

        validated_data['is_default'] = make_default

        return super().create(validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):

        make_default = validated_data.get(
            'is_default',
            instance.is_default
        )

        if make_default:
            Address.objects.filter(
                user=instance.user,
                is_default=True
            ).exclude(
                pk=instance.pk
            ).update(is_default=False)

        return super().update(instance, validated_data)
