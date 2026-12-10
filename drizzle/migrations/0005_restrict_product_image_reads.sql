DROP POLICY IF EXISTS "product_img_read" ON storage.objects;
CREATE POLICY "product_img_read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'product-images'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR (SELECT public.is_store_admin())
  )
);