import React from "react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Log for debugging; do not surface raw error to users.
    console.error("Unexpected UI error:", error);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#131313] text-[#f5f0e8] flex items-center justify-center px-6">
          <div className="max-w-md w-full text-center bg-black/40 border border-[#d4af37]/20 rounded-2xl p-8">
            <p className="text-[#d4af37] tracking-[0.2em] text-xs uppercase mb-3">BloomCraft</p>
            <h1 className="text-2xl font-semibold mb-3" style={{ fontFamily: 'Playfair Display, serif' }}>Something went wrong</h1>
            <p className="text-gray-300 text-sm mb-6">An unexpected error occurred. Please refresh the page and try again.</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="bg-[#d4af37] text-black px-6 py-2.5 rounded-lg font-semibold hover:bg-yellow-500 transition"
            >
              Refresh page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
