import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { getPublicCatalogImagePath } from './product-images';

export const getPublicProductImageUrl = createServerFn({ method: 'GET' })
  .inputValidator((input) => z.object({ productId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const url = process.env['SUPABASE_URL'];
    const publishableKey = process.env['SUPABASE_PUBLISHABLE_KEY'];
    const publicUrl = import.meta.env['VITE_SUPABASE_URL'];
    if (!url || !publishableKey || !publicUrl) return null;

    const publicClient = createClient<Database>(url, publishableKey, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(
            typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined,
          );
          if (init?.headers) {
            new Headers(init.headers).forEach((value, key) => headers.set(key, value));
          }
          if (publishableKey.startsWith('sb_') && headers.get('Authorization') === `Bearer ${publishableKey}`) {
            headers.delete('Authorization');
          }
          headers.set('apikey', publishableKey);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const { data: product, error: productError } = await publicClient
      .from('products')
      .select('active,image_path')
      .eq('id', data.productId)
      .eq('active', true)
      .maybeSingle();
    if (productError) return null;

    const imagePath = product ? getPublicCatalogImagePath(product) : null;
    if (!imagePath) return null;

    try {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { data: signedImage, error: signingError } = await supabaseAdmin
        .storage
        .from('product-images')
        .createSignedUrl(imagePath, 3600);
      if (signingError) {
        console.error('Catalog image link could not be created.');
        return null;
      }
      const signedUrl = new URL(signedImage.signedUrl);
      const publicBaseUrl = new URL(publicUrl);
      signedUrl.protocol = publicBaseUrl.protocol;
      signedUrl.host = publicBaseUrl.host;
      return signedUrl.toString();
    } catch {
      console.error('Catalog image link could not be created.');
      return null;
    }
  });