-- Proyeksi terbatas untuk dua rute bootstrap. Hak login lokal diatur lewat db:runtime.
CREATE VIEW rk.demo_guides WITH (security_barrier = true) AS
SELECT id, topic, title, body
FROM rk.articles
WHERE deleted_at IS NULL AND published_at <= CURRENT_TIMESTAMP
  AND id IN (
    'b3ab8101-b83e-4abd-931f-b488f7000001',
    'b3ab8101-b83e-4abd-931f-b488f7000002',
    'b3ab8101-b83e-4abd-931f-b488f7000003'
  );
REVOKE ALL ON rk.demo_guides FROM PUBLIC;
