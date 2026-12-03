-- Fotos de productos y marcas: lectura pública, subida solo administración y gerencia
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "catalogo lectura publica" on storage.objects for select
  using (bucket_id = 'catalogo');
create policy "catalogo sube admin" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalogo' and public.ve_finanzas());
create policy "catalogo edita admin" on storage.objects for update to authenticated
  using (bucket_id = 'catalogo' and public.ve_finanzas());
create policy "catalogo borra admin" on storage.objects for delete to authenticated
  using (bucket_id = 'catalogo' and public.ve_finanzas());
