-- A deferred trigger fires at commit after the function that wrote the rows returned.
-- Use its fixed search_path and owner privileges without granting access to the tables.
ALTER FUNCTION rk.require_family_owner() SECURITY DEFINER;
REVOKE ALL ON FUNCTION rk.require_family_owner() FROM PUBLIC;
