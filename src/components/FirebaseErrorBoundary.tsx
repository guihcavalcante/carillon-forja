import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#111318] text-[#F2ECE0] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-[#161922] border border-[#B8925A]/40 p-7 flex flex-col gap-4">
            <h1 className="font-display text-2xl font-bold text-[#F2CF83]">
              Algo saiu do compasso
            </h1>
            <p className="text-sm text-[#C9C1B4] leading-relaxed">
              Não foi possível concluir a operação no momento. Recarregue para retomar sua sessão.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-start px-5 py-2.5 rounded-lg bg-[#D4A855] hover:bg-[#E5BC6B] text-[#111318] font-bold text-sm cursor-pointer"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
