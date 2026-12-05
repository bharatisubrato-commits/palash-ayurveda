import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `${parsed.error} (${parsed.operationType || 'read'} on ${parsed.path || 'database'})`;
      }
    } catch {
      // Keep raw message if not JSON
    }
    return { hasError: true, errorMessage: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full bg-white border border-[#E2DACB] rounded-xl p-8 text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-3">
              Palash Ayurveda
            </p>
            <h1 className="font-display text-3xl text-[#14281D] font-semibold mb-3">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#4A5D52] mb-6 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="inline-flex items-center justify-center px-6 py-3 bg-[#1B4332] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#14281D] transition-colors cursor-pointer"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
