import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090C11] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#11161F] border border-slate-800 p-7 space-y-4">
            <h1 className="font-display text-3xl font-bold text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              We ran into an unexpected error while syncing your training data. Reload the page to recover cleanly.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-xl bg-[#B8F500] hover:bg-[#a7de00] text-slate-950 font-semibold text-sm transition-colors"
            >
              Reload AKFitness
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
