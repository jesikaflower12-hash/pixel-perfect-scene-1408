import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { images } from '@/lib/catalog';
export function ProductImage({imageKey,path,alt,className,width=374,height=1024}:{imageKey:string;path?:string|null;alt:string;className?:string;width?:number;height?:number}){
 const {data}=useQuery({queryKey:['product-image',path],enabled:Boolean(path),staleTime:1800000,queryFn:async()=>{if(!path)return null;const {data,error}=await supabase.storage.from('product-images').createSignedUrl(path,3600);if(error)throw error;return data.signedUrl;}});
 return <img src={data||images[imageKey]} alt={alt} className={className} width={width} height={height} loading="lazy"/>;
}
