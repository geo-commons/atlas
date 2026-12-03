from uuid import uuid4


class AuditEventRequestMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # Use one ID per request to group changes to the same object
        # into one audit log entry.
        request.audit_event_request_id = uuid4()
        return self.get_response(request)
