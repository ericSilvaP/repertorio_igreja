# Repertório da Igreja

PWA para consulta pública e manutenção do repertório dos ministérios. A interface foi implementada a partir do protótipo aprovado em `docs/prototipo`.

## Configuração necessária

1. Crie um projeto no [Supabase](https://supabase.com) e execute, na ordem, `supabase/migrations/20261218_catalogo.sql` e `supabase/migrations/20261220_perfis_disponiveis_login.sql` no **SQL Editor**.
2. Em **Authentication > Providers > Email**, mantenha o provedor Email ativo. Para uso interno, desative a confirmação de e-mail ou confirme cada conta criada manualmente.
3. Em **Authentication > Users**, crie as contas com estes e-mails internos (e as senhas que serão entregues): `jovens@repertorio.local`, `criancas@repertorio.local`, `mulheres@repertorio.local`, `louvor@repertorio.local` e `geral@repertorio.local`. Se mudar o domínio, ajuste `NEXT_PUBLIC_AUTH_EMAIL_DOMAIN`.
4. Para cada conta, copie o UUID do usuário e crie o perfil no SQL Editor. Para os ministérios, use o UUID correto de `ministerios`:
   ```sql
   insert into public.perfis (id, papel, ministerio_id)
   values ('UUID_DO_USUARIO', 'ministerio', 'UUID_DO_MINISTERIO');
   -- administrador geral:
   insert into public.perfis (id, papel) values ('UUID_DO_GERAL', 'geral');
   ```
5. Copie `.env.example` para `.env.local` e informe `NEXT_PUBLIC_SUPABASE_URL` e a chave **publishable/anon**. Nunca use a `service_role` no site.

## Executar e publicar

```bash
npm install
npm run dev
npm run build
```

Publique na Vercel ou Netlify e cadastre as mesmas variáveis de ambiente. Defina também `NEXT_PUBLIC_SITE_URL` com a URL final para os metadados. O PWA registra um service worker e usa `manifest.webmanifest`; teste a instalação após a publicação HTTPS.

## Uso administrativo

O login é o nome do perfil (por exemplo, `louvor` ou `geral`), não o e-mail. Cada perfil de ministério só pode criar, alterar ou excluir músicas do próprio ministério; isso é protegido também pelas políticas RLS no banco. O perfil `geral` administra e renomeia a lista de ministérios no app e exporta todas as músicas em CSV. Contas e senhas são criadas/trocadas exclusivamente no painel do Supabase.

O botão de PDF gera e baixa a letra no navegador. A pasta de destino depende do navegador e do aparelho.
