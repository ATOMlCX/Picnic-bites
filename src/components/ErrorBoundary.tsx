import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('PicnicBites ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyText = 'Something interrupted loading PicnicBites. Please refresh and try again.';
    if (this.state.message.includes('Missing or insufficient permissions')) {
      friendlyText = 'You do not have permission to access this section. Please sign in as an organiser or return to the public menu.';
    }

    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full bg-white border border-[#E7E1D8] rounded-xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-[#D95D1E]/10 text-[#D95D1E] flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1C1917] mb-2">
            Unable to display this view
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed mb-6">{friendlyText}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.hash = '';
              window.location.reload();
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#133124] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reload PicnicBites
          </button>
        </div>
      </div>
    );
  }
}
