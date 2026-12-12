import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Kutilmagan xatolik yuz berdi',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onGoHome?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          data-error-boundary="true"
          className="min-h-screen bg-background text-on-background flex items-center justify-center p-6"
        >
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/25 shadow-lg p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-error/10 text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[30px]">error_outline</span>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-headline font-bold text-lg text-on-surface">
                Sahifani ochishda xatolik yuz berdi
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Ma’lumotlarni ko‘rsatishda kutilmagan xato chiqdi. Qayta urinib ko‘ring yoki bosh sahifaga qayting.
              </p>
              {this.state.errorMessage && (
                <p className="text-[11px] font-mono text-error/80 bg-error/5 rounded-lg px-3 py-2 break-words">
                  {this.state.errorMessage}
                </p>
              )}
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="px-4 py-2.5 rounded-xl bg-surface-container-high text-on-surface text-xs font-bold hover:bg-surface-container-highest transition-colors"
              >
                Qayta urinish
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 transition-colors"
              >
                Bosh sahifaga qaytish
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
