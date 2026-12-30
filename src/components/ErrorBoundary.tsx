import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Meridian boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f2f5f9] p-6">
          <div className="max-w-md w-full rounded-3xl bg-white/80 backdrop-blur-xl border border-white p-8 shadow-xl text-center">
            <h1 className="font-display text-2xl font-bold text-[#0f172a]">
              Something interrupted your view
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Your local roadmap draft is safe. Reload to resume designing your wallpapers.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1e40af] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3a9e] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Meridian
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
