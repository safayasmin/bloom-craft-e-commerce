
import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from products.models import Product


class Command(BaseCommand):
    help = "Import products from JSON file"

    def handle(self, *args, **kwargs):

        file_path = (
            Path(settings.BASE_DIR)
            / "products"
            / "data"
            / "products.json"
        )

        with open(file_path, "r", encoding="utf-8") as file:
            products = json.load(file)

        if not isinstance(products, list):
            raise CommandError("JSON must contain a list of products.")

        imported_count = 0

        for item in products:

            Product.objects.update_or_create(
                legacy_id=str(item["id"]),
                defaults={
                    "title": item["title"],
                    "price": item["price"],
                    "img": item["img"],
                    "category": item["category"],
                    "stock": item.get("stock"),
                    "description": item["description"],
                }
            )

            imported_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"{imported_count} products imported successfully!"
            )
        )
