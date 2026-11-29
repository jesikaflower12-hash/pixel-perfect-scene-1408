import { AdminNav } from '@/components/admin-nav';
import { ProductImage } from '@/components/product-image';
import { uploadImage } from '@/lib/commerce';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { images, rupiah, seo } from '@/lib/catalog';
import type { Database } from '@/integrations/supabase/types';

type Row = Database['public']['Tables']['products']['Row'];
const blank = { name: '', slug: '', price: 0, stock: 0, category: '', description: '', image_key: 'purple-rose', active: true, best_seller: false, new_arrival: false };

export const Route = createFileRoute('/_authenticated/admin/dashboard')({
  head: () => seo('Admin Dashboard', 'Pengelolaan produk dan stok toko Jesika Flower.'),
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc('is_store_admin');
    if (!data) throw redirect({ to: '/account' });
  },
  component: Admin,
});

function Admin() {
  const {user}=Route.useRouteContext();
  const contextUserId=()=>user.id;
  const qc = useQueryClient();
  const [edit, setEdit] = useState<Partial<Row> | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, isPending, error } = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const { data, error } = await supabase.from('products').select('*').order('created_at');
      if (error) throw error;
      return data;
    },
  });
  async function refresh() { await qc.invalidateQueries({ queryKey: ['admin-products'] }); await qc.invalidateQueries({ queryKey: ['catalog'] }); }
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!edit) return;
    if (!edit.name?.trim() || !edit.category?.trim()) { toast.error('Nama dan kategori wajib diisi.'); return; }
    if ((edit.price ?? 0) < 0 || (edit.stock ?? 0) < 0) { toast.error('Harga dan stok tidak boleh negatif.'); return; }
    setBusy(true);
    const slug = edit.slug?.trim() || edit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const payload = { name: edit.name.trim(), slug, price: Number(edit.price), stock: Number(edit.stock), category: edit.category.trim(), description: edit.description ?? '', image_key: edit.image_key ?? 'purple-rose', active: Boolean(edit.active), best_seller: Boolean(edit.best_seller), new_arrival: Boolean(edit.new_arrival), sample_data: false, image_path: edit.image_path ?? null };
    const { error } = edit.id ? await supabase.from('products').update(payload).eq('id', edit.id) : await supabase.from('products').insert(payload);
    setBusy(false);
    if (error) { toast.error(error.code === '23505' ? 'Slug sudah dipakai produk lain.' : 'Gagal menyimpan produk.'); return; }
    toast.success('Produk disimpan.'); setEdit(null); refresh();
  }
  async function remove(p: Row) {
    if (!confirm(`Hapus "${p.name}"?`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    error ? toast.error('Gagal menghapus produk.') : (toast.success('Produk dihapus.'), refresh());
  }
  const set = (k: keyof Row, v: unknown) => setEdit(x => ({ ...x, [k]: v }));
  return <>
    <div className="page-heading"><span className="eyebrow">JESIKA FLOWER OPERATIONS</span><h1>Admin Dashboard</h1><p>Kelola produk, harga, dan stok.</p></div>
    <section className="page-width section"><AdminNav/>
      <div className="flex items-center justify-between mb-5 gap-3"><h2 className="text-3xl">Produk ({data?.length ?? 0})</h2><Button onClick={() => setEdit({ ...blank })}>Tambah produk</Button></div>
      {edit && <form onSubmit={save} className="form-stack mb-8 border border-border rounded-lg p-5">
        <h3 className="text-xl">{edit.id ? 'Ubah produk' : 'Produk baru'}</h3>
        <label>Nama<input className="field" value={edit.name ?? ''} onChange={e => set('name', e.target.value)} /></label>
        <label>Slug (opsional)<input className="field" value={edit.slug ?? ''} onChange={e => set('slug', e.target.value)} /></label>
        <label>Kategori<input className="field" value={edit.category ?? ''} onChange={e => set('category', e.target.value)} /></label>
        <label>Harga (Rp)<input className="field" type="number" min={0} value={edit.price ?? 0} onChange={e => set('price', Number(e.target.value))} /></label>
        <label>Stok<input className="field" type="number" min={0} value={edit.stock ?? 0} onChange={e => set('stock', Number(e.target.value))} /></label>
        <label>Foto<select className="field" value={edit.image_key ?? ''} onChange={e => set('image_key', e.target.value)}>{Object.keys(images).map(k => <option key={k}>{k}</option>)}</select></label>
        <label>Unggah foto produk<input aria-label="Foto produk" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);try{const path=await uploadImage('product-images',file,contextUserId());set('image_path',path);toast.success('Foto siap disimpan.');}catch(e){toast.error(e instanceof Error?e.message:'Foto gagal diunggah.');}finally{setBusy(false);}}}/></label>{edit.image_path&&<><ProductImage imageKey={edit.image_key??'purple-rose'} path={edit.image_path} alt="Foto produk" className="size-24 object-cover"/><Button variant="ghost" type="button" onClick={()=>set('image_path',null)}>Gunakan foto bawaan</Button></>}<label>Deskripsi<textarea className="field" value={edit.description ?? ''} onChange={e => set('description', e.target.value)} /></label>
        <div className="flex flex-wrap gap-4 text-sm">{(['active', 'best_seller', 'new_arrival'] as const).map(k => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={Boolean(edit[k])} onChange={e => set(k, e.target.checked)} />{k === 'active' ? 'Tampil di toko' : k === 'best_seller' ? 'Best Seller' : 'Produk baru'}</label>)}</div>
        <div className="flex gap-3"><Button type="submit" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button><Button type="button" variant="outline" onClick={() => setEdit(null)}>Batal</Button></div>
      </form>}
      {isPending ? <p className="text-sm">Memuat…</p> : error ? <p className="text-sm text-destructive">Produk tidak dapat dimuat.</p> :
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b border-border"><th className="py-2">Produk</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th></th></tr></thead><tbody>
          {data?.map(p => <tr key={p.id} className="border-b border-border"><td className="py-2 flex items-center gap-3"><ProductImage imageKey={p.image_key} path={p.image_path} alt="" width={40} height={40} className="size-10 object-cover rounded" />{p.name}</td><td>{p.category}</td><td>{rupiah(p.price)}</td><td className={p.stock === 0 ? 'text-destructive' : ''}>{p.stock}</td><td>{p.active ? 'Aktif' : 'Disembunyikan'}</td><td className="text-right whitespace-nowrap"><Button size="sm" variant="outline" onClick={() => setEdit(p)}>Ubah</Button> <Button size="sm" variant="ghost" onClick={() => remove(p)}>Hapus</Button></td></tr>)}
        </tbody></table></div>}
    </section>
  </>;
}
