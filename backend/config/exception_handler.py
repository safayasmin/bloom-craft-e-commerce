from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
from django.db import DatabaseError
import logging

logger = logging.getLogger(__name__)


def custom_exception_handler(exc, context):
    """Use DRF's default handler first to preserve existing API response shapes.
    Only normalize unexpected/unhandled errors to a safe, user-friendly message."""
    response = exception_handler(exc, context)

    if response is not None:
        return response

    if isinstance(exc, DatabaseError):
        logger.exception("Database error in API request", exc_info=exc)
        return Response(
            {"detail": "A temporary data error occurred. Please try again."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    logger.exception("Unhandled API exception", exc_info=exc)
    return Response(
        {"detail": "Something went wrong. Please try again later."},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
