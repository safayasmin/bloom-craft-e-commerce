from decimal import Decimal, InvalidOperation
import json
import os
import re

from django.core.files.storage import default_storage
from django.core.files.uploadedfile import UploadedFile
from django.db import transaction
from rest_framework import serializers

from .models import Product, ProductVariant


HEX_COLOR_RE = re.compile(r"^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")


def resolve_product_media_url(request, raw_url):
    if not raw_url:
        return ""
    if (
        request is not None
        and isinstance(raw_url, str)
        and raw_url.startswith("/media/")
    ):
        return request.build_absolute_uri(raw_url)
    return raw_url


def build_product_images_list(obj, request):
    gallery = []
    seen_urls = set()

    front_url = resolve_product_media_url(request, (obj.img or "").strip())
    if front_url:
        gallery.append(
            {
                "angle": "front",
                "label": "Front View",
                "url": front_url,
            }
        )
        seen_urls.add(front_url)

    if obj.side_image:
        side_url = resolve_product_media_url(request, obj.side_image.url)
        if side_url and side_url not in seen_urls:
            gallery.append(
                {
                    "angle": "side",
                    "label": "Side View",
                    "url": side_url,
                }
            )
            seen_urls.add(side_url)

    if obj.back_image:
        back_url = resolve_product_media_url(request, obj.back_image.url)
        if back_url and back_url not in seen_urls:
            gallery.append(
                {
                    "angle": "back",
                    "label": "Back View",
                    "url": back_url,
                }
            )
            seen_urls.add(back_url)

    return gallery


def save_cover_img_upload(uploaded_file):
    filename = os.path.basename(getattr(uploaded_file, "name", "front.webp")) or "front.webp"
    saved_path = default_storage.save(f"products/front/{filename}", uploaded_file)
    return default_storage.url(saved_path)


def parse_json_list_payload(raw_value, field_label):
    if raw_value is None or raw_value == "":
        return []
    if isinstance(raw_value, str):
        try:
            parsed = json.loads(raw_value)
        except json.JSONDecodeError:
            raise serializers.ValidationError(f"Invalid {field_label} format.")
    else:
        parsed = raw_value

    if not isinstance(parsed, list):
        raise serializers.ValidationError(f"{field_label} must be a list.")

    return parsed


def normalize_colors_payload(raw_colors):
    items = parse_json_list_payload(raw_colors, "colors")
    cleaned = []
    seen_names = set()

    for item in items:
        if not isinstance(item, dict):
            raise serializers.ValidationError("Each color must have a name and hex code.")
        name = str(item.get("name", "")).strip()
        hex_code = str(item.get("hex", "")).strip()

        if not name:
            raise serializers.ValidationError("Color name cannot be empty.")
        if not HEX_COLOR_RE.match(hex_code):
            raise serializers.ValidationError(
                f"Invalid hex color '{hex_code}' for '{name}'."
            )

        lowered = name.lower()
        if lowered in seen_names:
            raise serializers.ValidationError(
                f"Duplicate color '{name}' is not allowed."
            )
        seen_names.add(lowered)
        cleaned.append({"name": name, "hex": hex_code.upper()})

    return cleaned


def normalize_variants_payload(raw_variants):
    items = parse_json_list_payload(raw_variants, "variants")
    cleaned = []
    seen_sizes = set()

    for item in items:
        if not isinstance(item, dict):
            raise serializers.ValidationError("Each variant must be an object.")

        variant_id = item.get("id")
        size = str(item.get("size", "")).strip()
        if not size:
            raise serializers.ValidationError("Variant name is required.")

        lowered_size = size.lower()
        if lowered_size in seen_sizes:
            raise serializers.ValidationError(
                f"Duplicate variant '{size}' is not allowed."
            )
        seen_sizes.add(lowered_size)

        raw_flower_count = item.get("flower_count")
        flower_count = None
        if raw_flower_count not in (None, ""):
            if isinstance(raw_flower_count, bool) or (
                isinstance(raw_flower_count, float)
                and not raw_flower_count.is_integer()
            ):
                raise serializers.ValidationError(
                    f"Flower count for '{size}' must be a whole number."
                )
            try:
                flower_count = int(raw_flower_count)
            except (TypeError, ValueError):
                raise serializers.ValidationError(
                    f"Flower count for '{size}' must be a whole number."
                )
            if flower_count < 1:
                raise serializers.ValidationError(
                    f"Flower count for '{size}' must be at least 1."
                )

        try:
            price = Decimal(str(item.get("price", "")))
        except (InvalidOperation, TypeError, ValueError):
            raise serializers.ValidationError(
                f"Valid price is required for variant '{size}'."
            )
        if price <= 0:
            raise serializers.ValidationError(
                f"Price for variant '{size}' must be greater than zero."
            )

        try:
            stock = int(item.get("stock", 0))
        except (TypeError, ValueError):
            raise serializers.ValidationError(
                f"Stock for variant '{size}' must be a whole number."
            )
        if stock < 0:
            raise serializers.ValidationError(
                f"Stock for variant '{size}' cannot be negative."
            )

        cleaned.append(
            {
                "id": variant_id,
                "size": size,
                "flower_count": flower_count,
                "price": price,
                "stock": stock,
                "is_active": bool(item.get("is_active", True)),
            }
        )

    return cleaned


class FlexibleImageOrUrlField(serializers.Field):
    def to_internal_value(self, data):
        if isinstance(data, UploadedFile):
            return serializers.ImageField().to_internal_value(data)
        if isinstance(data, str):
            return data.strip()
        if data is None:
            return ""
        raise serializers.ValidationError("Provide a valid image file or URL.")

    def to_representation(self, value):
        request = self.context.get("request")
        return resolve_product_media_url(request, value or "")


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "size",
            "flower_count",
            "price",
            "stock",
            "is_active",
        ]


class ProductSerializer(serializers.ModelSerializer):
    images = serializers.SerializerMethodField()
    variants = serializers.SerializerMethodField()

    class Meta:
        model = Product

        fields = [
            'id',
            'title',
            'price',
            'img',
            'side_image',
            'back_image',
            'images',
            'colors',
            'variants',
            'category',
            'stock',
            'description',
            'is_active',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    def get_images(self, obj):
        return build_product_images_list(obj, self.context.get('request'))

    def get_variants(self, obj):
        active_variants = [v for v in obj.variants.all() if v.is_active]
        return ProductVariantSerializer(active_variants, many=True).data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        data['img'] = resolve_product_media_url(request, data.get('img', ''))
        return data


class AdminProductSerializer(serializers.ModelSerializer):
    img = FlexibleImageOrUrlField(required=False)

    side_image = serializers.ImageField(
        required=False,
        allow_null=True,
    )

    back_image = serializers.ImageField(
        required=False,
        allow_null=True,
    )

    remove_side_image = serializers.BooleanField(
        write_only=True,
        required=False,
        default=False,
    )

    remove_back_image = serializers.BooleanField(
        write_only=True,
        required=False,
        default=False,
    )

    images = serializers.SerializerMethodField()
    variants = ProductVariantSerializer(many=True, read_only=True)

    description = serializers.CharField(
        required=False,
        allow_blank=True,
        default='',
    )

    stock = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=0,
    )

    class Meta:
        model = Product

        fields = [
            'id',
            'title',
            'price',
            'img',
            'side_image',
            'back_image',
            'remove_side_image',
            'remove_back_image',
            'images',
            'colors',
            'variants',
            'category',
            'description',
            'stock',
            'is_active',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    def get_images(self, obj):
        return build_product_images_list(obj, self.context.get('request'))

    def to_internal_value(self, data):
        has_get = hasattr(data, 'get')
        field_errors = {}
        parsed_colors = None
        has_colors_key = has_get and 'colors' in data
        if has_colors_key:
            try:
                parsed_colors = normalize_colors_payload(data.get('colors'))
            except serializers.ValidationError as exc:
                field_errors['colors'] = exc.detail

        parsed_variants = None
        has_variants_key = has_get and 'variants' in data
        if has_variants_key:
            try:
                parsed_variants = normalize_variants_payload(data.get('variants'))
            except serializers.ValidationError as exc:
                field_errors['variants'] = exc.detail

        if field_errors:
            raise serializers.ValidationError(field_errors)

        if has_get and hasattr(data, 'keys'):
            plain_data = {}
            for key in data.keys():
                if key == 'colors' and has_colors_key:
                    plain_data['colors'] = json.dumps(parsed_colors)
                elif key == 'variants':
                    continue
                else:
                    plain_data[key] = data.get(key)
        else:
            plain_data = data

        validated = super().to_internal_value(plain_data)

        if has_colors_key:
            validated['colors'] = parsed_colors
        if has_variants_key:
            validated['_parsed_variants'] = parsed_variants

        return validated

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                'Product name is required.'
            )

        return value

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                'Price must be greater than zero.'
            )

        return value

    def validate(self, attrs):
        raw_img = attrs.get('img')
        has_uploaded_front = isinstance(raw_img, UploadedFile)
        has_img_url = isinstance(raw_img, str) and bool(raw_img.strip())

        if self.instance is None:
            if not has_uploaded_front and not has_img_url:
                raise serializers.ValidationError(
                    {'img': 'Cover image is required.'}
                )
        elif 'img' in attrs and not has_uploaded_front and not has_img_url:
            raise serializers.ValidationError(
                {'img': 'Cover image is required.'}
            )

        variants_data = attrs.get('_parsed_variants')
        if variants_data:
            for item in variants_data:
                if not item.get('flower_count') or int(item['flower_count']) < 1:
                    raise serializers.ValidationError(
                        {
                            'variants': (
                                f"Flower count for '{item['size']}' must be a positive integer."
                            )
                        }
                    )

        return attrs

    def _sync_variants(self, product, variants_data):
        existing_by_id = {v.id: v for v in product.variants.all()}
        keep_ids = set()

        for item in variants_data:
            variant_id = item.get("id")
            if variant_id and int(variant_id) in existing_by_id:
                variant = existing_by_id[int(variant_id)]
                variant.size = item["size"]
                variant.flower_count = item["flower_count"]
                variant.price = item["price"]
                variant.stock = item["stock"]
                variant.is_active = item["is_active"]
                variant.save()
                keep_ids.add(variant.id)
            else:
                variant, _ = ProductVariant.objects.update_or_create(
                    product=product,
                    size=item["size"],
                    defaults={
                        "flower_count": item["flower_count"],
                        "price": item["price"],
                        "stock": item["stock"],
                        "is_active": item["is_active"],
                    },
                )
                keep_ids.add(variant.id)

        product.variants.exclude(id__in=keep_ids).delete()

    @transaction.atomic
    def create(self, validated_data):
        variants_data = validated_data.pop('_parsed_variants', None)
        validated_data.pop('remove_side_image', None)
        validated_data.pop('remove_back_image', None)

        raw_img = validated_data.get('img')
        if isinstance(raw_img, UploadedFile):
            validated_data['img'] = save_cover_img_upload(raw_img)

        product = super().create(validated_data)

        if variants_data is not None:
            self._sync_variants(product, variants_data)

        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        variants_data = validated_data.pop('_parsed_variants', None)
        remove_side = validated_data.pop('remove_side_image', False)
        remove_back = validated_data.pop('remove_back_image', False)

        raw_img = validated_data.get('img')
        if isinstance(raw_img, UploadedFile):
            validated_data['img'] = save_cover_img_upload(raw_img)

        if remove_side and 'side_image' not in validated_data:
            instance.side_image = None

        if remove_back and 'back_image' not in validated_data:
            instance.back_image = None

        product = super().update(instance, validated_data)

        if variants_data is not None:
            self._sync_variants(product, variants_data)

        return product
