import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getReadableErrorMessage } from '../lib/firestoreError';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: unknown;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#D8E0E8] rounded-xl p-8">
            <p className="text-xs font-medium text-[#475467] mb-2">Pemulihan Aplikasi</p>
            <h1 className="text-xl font-semibold text-[#101828] mb-3">
              Terjadi gangguan pada proses ini
            </h1>
            <p className="text-sm text-[#475467] leading-relaxed mb-6">
              {getReadableErrorMessage(this.state.error)}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="px-5 py-2.5 bg-[#082452] text-white text-sm font-medium rounded-lg hover:bg-[#04142E] transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
