-- A workspace cascade removes guests and tables together. Validate the table
-- reference at transaction commit, after both cascade branches have run.
ALTER TABLE "rsvp_responses"
  ALTER CONSTRAINT "rsvp_responses_organization_id_event_id_dinner_table_id_dinner_"
  DEFERRABLE INITIALLY DEFERRED;
