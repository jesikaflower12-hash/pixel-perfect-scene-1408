import { createFileRoute, Link } from '@tanstack/react-router';
import { seo } from '@/lib/catalog';
import hero from '@/assets/floral-hero.jpg';
import { Button } from '@/components/ui/button';
export const Route=createFileRoute('/about')({head:()=>seo('Our Story','Kenali Jesika Flower, buket yang dirangkai dengan perhatian untuk setiap momen indah.'),component:About});
function About(){return <><div className="page-heading"><span className="eyebrow">THOUGHTFULLY ARRANGED</span><h1>The Jesika Flower Story</h1><p>Fresh Flowers, Beautiful Moments.</p></div><section className="page-width section story-inner"><img src={hero} alt="Buket mawar lavender Jesika Flower" width={600} height={350}/><div><span className="eyebrow">BLOOMING WITH LOVE</span><h2>Every flower tells a story.</h2><p>JESIKA FLOWER menghadirkan bunga segar, artificial flowers, flower box, buket uang, buket snack, dan hadiah custom untuk momen yang spesial.</p><p>Kami ingin setiap hadiah menjadi ungkapan yang personal. Pilih jenis bunga, nuansa wrapping, dan pesan yang mewakili cerita Anda.</p><Button asChild><Link to="/shop" search={{}}>Temukan buket Anda</Link></Button></div></section></>;}
