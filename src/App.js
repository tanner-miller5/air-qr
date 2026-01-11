// src/App.js
import './App.css';
import AirQrStudio from './components/AirQrStudio';

function App() {
  return (
      <div className="App">
        <header className="App-header">
          <h1>Air-QR</h1>
          <p>Steganographic QR Embedding Protocol</p>
        </header>
        <main style={{ backgroundColor: '#282c34', minHeight: '100vh' }}>
          <AirQrStudio />
        </main>
      </div>
  );
}

export default App;