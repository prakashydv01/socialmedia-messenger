-- Public bucket for files staff send to customers. Paths are random and unguessable.
insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', true, 10485760)
on conflict (id) do nothing;
