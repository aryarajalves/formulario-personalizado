import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const DEFAULT_BRANDING = {
  app_name: 'Formulario',
  logo_url: null,
  login_image_url: null,
};

const BrandingContext = createContext({
  branding: DEFAULT_BRANDING,
  loadingBranding: false,
  refreshBranding: async () => {},
  setBrandingState: () => {},
});

function applyDocumentBranding(branding) {
  if (typeof document === 'undefined') return;
  const appName = (branding?.app_name || 'Formulario').trim();
  document.title = appName;

  const iconHref = branding?.logo_url || '/vite.svg';
  let link = document.querySelector("link[rel~='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = iconHref;
}

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(DEFAULT_BRANDING);
  const [loadingBranding, setLoadingBranding] = useState(true);

  const setBrandingState = useCallback((next) => {
    const merged = {
      app_name: next?.app_name || 'Formulario',
      logo_url: next?.logo_url || null,
      login_image_url: next?.login_image_url || null,
    };
    setBranding(merged);
    applyDocumentBranding(merged);
  }, []);

  const refreshBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/branding');
      if (res.ok) {
        const data = await res.json();
        setBrandingState(data);
      }
    } catch {
      // Mantém branding padrão se offline
    } finally {
      setLoadingBranding(false);
    }
  }, [setBrandingState]);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider
      value={{ branding, loadingBranding, refreshBranding, setBrandingState }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
