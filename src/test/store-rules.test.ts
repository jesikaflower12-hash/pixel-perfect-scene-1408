import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
const sql=readFileSync('drizzle/migrations/0000_florist_foundation.sql','utf8');
describe('customer isolation and role rules',()=>{
 it('public signup can only assign customer',()=>{const trigger=sql.split('CREATE FUNCTION public.on_customer_signup()')[1]?.split('CREATE TRIGGER')[0];expect(trigger).toContain("VALUES(NEW.id,'customer')");expect(trigger).not.toContain("->>'role'");});
 it('customers cannot assign their own roles',()=>{expect(sql).toContain('GRANT SELECT ON public.user_roles TO authenticated');expect(sql).not.toMatch(/GRANT[^;]*(?:INSERT|UPDATE|ALL)[^;]*public\.user_roles TO authenticated/);});
 it('catalog edits require store admin privileges',()=>{expect(sql).toContain('USING(public.is_store_admin()) WITH CHECK(public.is_store_admin())');});
 it('wishlists are owner scoped',()=>{expect(sql).toContain('USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid())');});
 it('includes at least fifteen requested seed products',()=>{expect(sql).toContain("'Fresh Red Rose Bouquet'");expect(sql).toContain("'Premium Flower Box'");const rows=sql.split('INSERT INTO public.products')[1]?.match(/^\('/gm)||[];expect(rows).toHaveLength(15);});
});
