import { createFileRoute, Link } from '@tanstack/react-router';
import { ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { seo } from '@/lib/catalog';
export const Route=createFileRoute('/cart')({head:()=>seo('Shopping Bag','Keranjang buket dan hadiah pilihan Jesika Flower.'),component:Cart});
function Cart(){return <div className="empty-state min-h-96"><ShoppingBag className="mx-auto size-10 text-primary mb-5"/><h2>Your Shopping Bag</h2><p>Pemesanan dan checkout menunggu aktivasi layanan toko.<br/>Anda dapat menjelajahi koleksi dan menyimpan wishlist.</p><Button asChild><Link to="/shop" search={{}}>Explore Our Collection</Link></Button></div>;}
