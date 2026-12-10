import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { images } from '@/lib/catalog';
import { getPublicProductImageUrl } from '@/lib/product-images.functions';

export function ProductImage({imageKey,path,productId,alt,className,width=374,height=1024}:{imageKey:string;path?:string|null;productId?:string;alt:string;className?:string;width?:number;height?:number}){
 const {data}=useQuery({queryKey:['product-image',productId,path],enabled:Boolean(path),staleTime:1800000,queryFn:async()=>{
  if(!path)return null;
  if(productId){
   const catalogUrl=await getPublicProductImageUrl({data:{productId}});
   if(catalogUrl)return catalogUrl;
  }
  const {data:signed,error}=await supabase.storage.from('product-images').createSignedUrl(path,3600);
  if(error)return null;
  return signed.signedUrl;
 }});
 return <img src={data||images[imageKey]} alt={alt} className={className} width={width} height={height} loading="lazy"/>;
}
