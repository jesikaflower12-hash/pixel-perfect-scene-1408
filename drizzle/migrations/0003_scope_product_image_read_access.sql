DROP POLICY IF EXISTS "product_img_read" ON storage.objects;
CREATE POLICY "product_img_read"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'product-images'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR EXISTS (
      SELECT 1
      FROM public.products AS p
      WHERE p.image_path = storage.objects.name
        AND p.active = true
    )
    OR (SELECT public.is_store_admin())
  )
);