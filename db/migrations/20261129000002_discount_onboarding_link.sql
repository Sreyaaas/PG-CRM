-- migrate:up

-- A discount request made while approving a check-in names that check-in request, so the approve sheet on ANY
-- phone can reopen with the bed and rent the owner approved. Same building enforced by the composite FK; set once
-- on insert (app.discount_requests_guard already refuses changes to anything but the decision).
ALTER TABLE onboarding_requests ADD CONSTRAINT uq_onboarding_requests_id_property UNIQUE (id, property_id);
ALTER TABLE discount_requests ADD COLUMN onboarding_request_id uuid;
ALTER TABLE discount_requests
  ADD CONSTRAINT fk_discount_requests_onboarding
  FOREIGN KEY (onboarding_request_id, property_id) REFERENCES onboarding_requests (id, property_id);
CREATE INDEX idx_discount_requests_onboarding ON discount_requests (onboarding_request_id);

-- migrate:down
DROP INDEX IF EXISTS idx_discount_requests_onboarding;
ALTER TABLE discount_requests DROP CONSTRAINT IF EXISTS fk_discount_requests_onboarding;
ALTER TABLE discount_requests DROP COLUMN IF EXISTS onboarding_request_id;
ALTER TABLE onboarding_requests DROP CONSTRAINT IF EXISTS uq_onboarding_requests_id_property;
