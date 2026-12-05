'use client';

import { AlertCircle, CloudSun, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/app-providers';

interface AuthDialogProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
}

export function AuthDialog({ open, initialMode = 'login', onClose }: AuthDialogProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setMode(initialMode);
    setErrorMessage(null);
    setFieldErrors({});
  }, [initialMode, open]);

  const handleModeChange = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMessage(null);
    setFieldErrors({});
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      setPassword('');
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.detail);
        if (error.errors) {
          const map: Record<string, string> = {};
          for (const item of error.errors) {
            if (!map[item.field]) map[item.field] = item.message;
          }
          setFieldErrors(map);
        }
      } else {
        setErrorMessage('Unable to complete authentication. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <CloudSun className="size-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Atmos</span>
          </div>
          <DialogTitle>
            {mode === 'login' ? 'Sign in to Atmos' : 'Create your Atmos account'}
          </DialogTitle>
          <DialogDescription>
            Sync favorite locations, search history, units, and theme across devices.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleModeChange('login')}
            className={cn(
              'h-8 text-xs',
              mode === 'login'
                ? 'bg-background text-foreground shadow-xs hover:bg-background'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Sign in
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleModeChange('register')}
            className={cn(
              'h-8 text-xs',
              mode === 'register'
                ? 'bg-background text-foreground shadow-xs hover:bg-background'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Create account
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1.5">
              <Label htmlFor="auth-name">Full name</Label>
              <Input
                id="auth-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                autoFocus={mode === 'register'}
                autoComplete="name"
                placeholder="Jane Doe"
                aria-invalid={Boolean(fieldErrors.name)}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {fieldErrors.name && (
                <p className="text-xs text-destructive">{fieldErrors.name}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-email">Email address</Label>
            <Input
              id="auth-email"
              type="email"
              required
              autoFocus={mode === 'login'}
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {fieldErrors.email && (
              <p className="text-xs text-destructive">{fieldErrors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="auth-password">
              Password
              {mode === 'register' && (
                <span className="font-normal text-muted-foreground">(min 12 chars)</span>
              )}
            </Label>
            <Input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 12 : 1}
              maxLength={128}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="••••••••••••"
              aria-invalid={Boolean(fieldErrors.password)}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {fieldErrors.password && (
              <p className="text-xs text-destructive">{fieldErrors.password}</p>
            )}
          </div>

          {errorMessage && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{errorMessage}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting && <Loader2 className="size-4 animate-spin" />}
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
