import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

function extractFriendlyMessage(error: Error): string {
  try {
    const parsed = JSON.parse(error.message) as {
      error?: string;
      operationType?: string;
      path?: string;
    };
    if (parsed && typeof parsed.error === 'string') {
      const lower = parsed.error.toLowerCase();
      if (lower.includes('quota exceeded')) {
        return 'Daily database request quota has been reached. Access resets automatically at midnight Pacific time.';
      }
      if (lower.includes('missing or insufficient permissions')) {
        return 'Your current session does not have permission to perform this action. Please sign in with an authorised staff account or refresh the page.';
      }
      if (lower.includes('offline')) {
        return 'Unable to reach our cloud service right now. Please verify your internet connection and reload.';
      }
      return parsed.error;
    }
  } catch {
    // Non-JSON runtime error
  }
  return error.message || 'An unexpected error occurred while loading this view.';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    friendlyMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      friendlyMessage: extractFriendlyMessage(error),
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#0D0D0D] text-[#111111] dark:text-[#F5F5F5] flex items-center justify-center px-6">
          <div className="max-w-md w-full border border-[#EAEAEA] dark:border-[#242424] bg-[#FAFAFA] dark:bg-[#141414] p-8 space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#888888]">
              ALFY HOMES
            </p>
            <h1 className="font-serif text-2xl font-light text-[#111111] dark:text-[#F5F5F5]">
              Something interrupted this view
            </h1>
            <p className="text-sm text-[#666666] dark:text-[#A3A3A3] leading-relaxed">
              {this.state.friendlyMessage}
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111] text-[11px] uppercase tracking-[0.18em] font-medium cursor-pointer"
              >
                Reload page
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, friendlyMessage: '' })}
                className="px-5 py-2.5 border border-[#111111] dark:border-[#F5F5F5] text-[#111111] dark:text-[#F5F5F5] text-[11px] uppercase tracking-[0.18em] font-medium cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
