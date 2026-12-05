// Lazy-loaded login island: the official Privy React SDK mounted in a tiny React root next to the vanilla game.
// Nothing here is imported at boot; account.ts loads this chunk only when a player taps LOGIN (or already has an
// account slot on this device).
import { createElement as h, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { PrivyProvider, usePrivy, useLogin, type User } from '@privy-io/react-auth';
import { base } from 'viem/chains';

export interface PrivyState {
  ready: boolean; authenticated: boolean; user: User | null; modalOpen: boolean;
  login: () => void; logout: () => Promise<void>; linkGoogle: () => void; linkWallet: () => void;
  getToken: () => Promise<string | null>;
}
export interface IslandOpts { wallets: boolean }
export interface IslandHooks { onState: (s: PrivyState) => void; onLogin: (u: User, isNew: boolean) => void; onError: (code: string) => void }

const methods = (wallets: boolean) => (wallets ? ['google', 'email', 'wallet'] : ['google', 'email']) as ('google' | 'email' | 'wallet')[];

function Bridge({ hooks, opts }: { hooks: IslandHooks; opts: IslandOpts }) {
  const p = usePrivy();
  const ref = useRef(hooks); ref.current = hooks;
  const { login } = useLogin({ onComplete: ({ user, isNewUser }) => ref.current.onLogin(user, !!isNewUser), onError: err => ref.current.onError(String(err)) });
  useEffect(() => {
    ref.current.onState({ ready: p.ready, authenticated: p.authenticated, user: p.user ?? null, modalOpen: !!p.isModalOpen,
      login: () => login({ loginMethods: methods(opts.wallets) }), logout: () => p.logout(), linkGoogle: () => p.linkGoogle(), linkWallet: () => p.linkWallet(), getToken: () => p.getAccessToken() });
  }, [p.ready, p.authenticated, p.user, p.isModalOpen]);
  return null;
}

export function mountPrivy(appId: string, hooks: IslandHooks, opts: IslandOpts = { wallets: false }) {
  const el = document.createElement('div'); el.id = 'privyRoot'; document.body.appendChild(el);
  const logo = new URL('icons/icon-192.png', location.href).href;
  createRoot(el).render(h(PrivyProvider, {
    appId,
    config: {
      loginMethods: methods(opts.wallets),
      appearance: {
        theme: 'dark', accentColor: '#36d654', logo, landingHeader: 'Enter the TobyVerse', loginMessage: 'Your journey stays with your account.',
        ...(opts.wallets ? { walletChainType: 'ethereum-only' as const, showWalletLoginFirst: false,
          walletList: ['base_account', 'coinbase_wallet', 'metamask', 'detected_ethereum_wallets', 'wallet_connect_qr'] as ('base_account' | 'coinbase_wallet' | 'metamask' | 'detected_ethereum_wallets' | 'wallet_connect_qr')[] } : {}),
      },
      defaultChain: base, supportedChains: [base],
      embeddedWallets: { ethereum: { createOnLogin: 'off' } },
    },
    children: h(Bridge, { hooks, opts }),
  }));
}
