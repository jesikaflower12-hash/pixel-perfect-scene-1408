import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { lovable } from '@/integrations/lovable';
import { supabase } from '@/integrations/supabase/client';
import { seo } from '@/lib/catalog';

export const Route = createFileRoute('/auth')({
  head: () => seo('Welcome — Sign In', 'Masuk atau buat akun Jesika Flower untuk profil dan wishlist pribadi.'),
  component: Auth,
});

function googleErrorMessage(error: unknown) {
  const detail = error instanceof Error ? error.message.toLowerCase() : '';
  if (detail.includes('cancel')) return 'Proses masuk Google dibatalkan. Silakan coba lagi.';
  if (detail.includes('popup') || detail.includes('blocked')) return 'Jendela masuk Google terhalang. Izinkan jendela masuk lalu coba lagi.';
  if (detail.includes('network') || detail.includes('fetch')) return 'Koneksi ke Google bermasalah. Periksa internet lalu coba lagi.';
  return 'Tidak dapat masuk dengan Google saat ini. Periksa koneksi internet atau coba lagi.';
}

function Auth() {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setMessage('Jika email terdaftar, tautan reset akan dikirim. Periksa kotak masuk dan spam.');
      } else if (mode === 'register') {
        const { data, error: signupError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name } },
        });
        if (signupError) throw signupError;
        if (!data.session) {
          setMessage('Akun dibuat. Periksa email Anda untuk konfirmasi sebelum masuk.');
        } else {
          await navigate({ to: '/account' });
        }
      } else {
        const { error: signinError } = await supabase.auth.signInWithPassword({ email, password });
        if (signinError) throw signinError;
        const { data } = await supabase.auth.getUser();
        if (!data.user) throw new Error('Sesi belum tersedia. Silakan coba lagi.');
        const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', data.user.id);
        const isAdmin = roles?.some((role) => role.role === 'admin' || role.role === 'super_admin' || role.role === 'staff');
        await navigate({ to: isAdmin ? '/admin/dashboard' : '/account' });
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Tidak dapat melanjutkan. Silakan coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      if (result.redirected) return;
      const { data, error: sessionError } = await supabase.auth.getUser();
      if (sessionError) throw sessionError;
      if (!data.user) throw new Error('Sesi Google belum tersedia.');
      await navigate({ to: '/', replace: true });
    } catch (googleError) {
      setError(googleErrorMessage(googleError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-panel">
      <span className="eyebrow block text-center mb-3">YOUR BEAUTIFUL MOMENTS START HERE</span>
      <h1>{mode === 'forgot' ? 'Reset Your Password' : mode === 'register' ? 'Join Our Flower Family' : 'Welcome to Jesika Flower'}</h1>
      <p>{mode === 'register' ? 'Buat akun untuk menyimpan buket favorit Anda.' : mode === 'forgot' ? 'Masukkan email akun Anda.' : 'Senang bertemu Anda kembali.'}</p>
      <form className="form-stack" onSubmit={submit}>
        {mode === 'register' && <label>Nama lengkap<input className="field" required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" /></label>}
        <label>Email<input className="field" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        {mode !== 'forgot' && <label>Password<div className="relative"><input className="field pr-12" type={show ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1" aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</Button></div></label>}
        {mode === 'login' && <div className="flex justify-between items-center"><span className="text-xs text-muted-foreground">Sesi tersimpan di perangkat ini</span><Button variant="link" type="button" className="p-0 text-xs" onClick={() => { setMode('forgot'); setError(''); setMessage(''); }}>Lupa password?</Button></div>}
        {error && <p role="alert" className="error-text">{error}</p>}
        {message && <p role="status" className="text-sm text-primary">{message}</p>}
        <Button disabled={busy} type="submit">{busy ? 'Mohon tunggu…' : mode === 'login' ? 'Masuk' : mode === 'register' ? 'Buat akun' : 'Kirim tautan reset'}</Button>
      </form>
      {mode !== 'forgot' && <>
        <div className="auth-divider" role="separator" aria-label="atau"><span>atau</span></div>
        <Button type="button" variant="outline" className="google-auth-button" disabled={busy} onClick={signInWithGoogle}>
          <svg className="google-logo" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          {busy ? 'Mohon tunggu…' : mode === 'register' ? 'Daftar dengan Google' : 'Masuk dengan Google'}
        </Button>
      </>}
      <div className="mt-6 text-center text-xs text-muted-foreground">{mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'} <Button variant="link" className="p-0 h-auto text-xs" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setMessage(''); }}>{mode === 'login' ? 'Daftar sekarang' : 'Masuk'}</Button></div>
      <p className="text-center text-xs mt-5"><Link to="/">Kembali ke toko</Link></p>
    </div>
  );
}
