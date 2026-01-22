import React, { useState } from 'react';
import { Download, Upload, AlertCircle, Loader, UploadCloud } from 'lucide-react';

function App() {
  const [tickets, setTickets] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [qrCodes, setQrCodes] = useState([]);
  const [appUrl, setAppUrl] = useState('https://tronco3214.github.io/indexx/');
  const [secretKey, setSecretKey] = useState('123');
  const [firebaseUrl, setFirebaseUrl] = useState('https://queen2025-2-default-rtdb.firebaseio.com/');

  // HASH MEJORADO
  async function generateHash(id, holderName, eventName, timestamp, secretKey) {
    const data = `${id}|||${holderName}|||${eventName}|||${timestamp}|||${secretKey}`;
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Generar QR
  async function generateQRImage(text) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(text)}`;
  }

  // Subir tickets válidos a Firebase (WHITELIST)
  const uploadToFirebase = async () => {
    if (!window.firebase) {
      alert('❌ Error: Firebase no está cargado. Agrega los scripts en public/index.html');
      return;
    }
    if (!confirm(`¿Subir ${tickets.length} tickets a Firebase como válidos?\n\nSolo hazlo una vez y luego bloquea las reglas.`)) return;

    setUploading(true);
    try {
      firebase.initializeApp({ databaseURL: firebaseUrl });
      const db = firebase.database();

      for (const ticket of tickets) {
        await db.ref(`valid/${ticket.id}`).set({
          holderName: ticket.holderName,
          eventName: ticket.eventName,
          uploadedAt: Date.now()
        });
      }
      alert(`✅ ${tickets.length} tickets subidos correctamente a /valid (whitelist activa)`);
    } catch (error) {
      alert('❌ Error al subir: ' + error.message);
      console.error(error);
    }
    setUploading(false);
  };

  // Leer CSV
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const lines = text.split('\n');
      const headers = lines[0].toLowerCase().split(',');
      
      const parsedTickets = [];
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = lines[i].split(',');
        const ticket = {};
        headers.forEach((header, index) => {
          ticket[header.trim()] = values[index]?.trim() || '';
        });
        
        parsedTickets.push({
          id: ticket.id || ticket.ticket_id || ticket.codigo || `TICKET-${i}`,
          eventName: ticket.event_name || ticket.evento || 'Queen 2025',
          holderName: ticket.holder_name || ticket.titular || ticket.nombre || 'Sin nombre'
        });
      }
      
      setTickets(parsedTickets);
      alert(`✓ ${parsedTickets.length} tickets cargados correctamente`);
    };
    reader.readAsText(file);
  };

  // Generar todos los QRs
  const generateAllQRs = async () => {
    if (tickets.length === 0) return alert('⚠️ Primero carga un CSV');

    setGenerating(true);
    const generated = [];

    for (const ticket of tickets) {
      const timestamp = Date.now();
      const hash = await generateHash(ticket.id, ticket.holderName, ticket.eventName, timestamp, secretKey);
      
      const qrData = JSON.stringify({
        id: ticket.id,
        holderName: ticket.holderName,
        eventName: ticket.eventName,
        ts: timestamp,
        hash: hash
      });
      
      const qrUrl = `${appUrl}?data=${encodeURIComponent(qrData)}`;
      const qrImageUrl = await generateQRImage(qrUrl);
      
      generated.push({ ...ticket, qrImageUrl, qrUrl, hash, timestamp });
    }

    setQrCodes(generated);
    setGenerating(false);
    alert(`✅ ${generated.length} códigos QR generados exitosamente`);
  };

  // Descargar QR individual
  const downloadQR = async (qr) => {
    try {
      const response = await fetch(qr.qrImageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${qr.id}.png`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert('❌ Error al descargar QR');
    }
  };

  // Descargar todos como HTML para imprimir
  const downloadAllAsHTML = () => {
    const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Códigos QR - ${new Date().toLocaleDateString()}</title>
  <style>
    body { font-family: Arial; padding: 20px; background: #f5f5f5; }
    h1 { text-align: center; color: #333; }
    .info { text-align: center; margin-bottom: 30px; padding: 15px; background: white; border-radius: 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(350px, 1fr)); gap: 20px; }
    .card { background: white; padding: 25px; border-radius: 8px; text-align: center; box-shadow: 0 2px 4px rgba(0,0,0,0.1); page-break-inside: avoid; }
    .card img { max-width: 100%; height: auto; margin: 15px 0; }
    .ticket-id { font-family: monospace; font-weight: bold; font-size: 20px; margin: 10px 0; color: #0066cc; }
    .event-name { font-size: 16px; color: #666; margin: 5px 0; }
    .holder-name { font-size: 18px; font-weight: bold; color: #333; margin: 10px 0; }
    @media print {
      body { background: white; }
      .card { page-break-inside: avoid; border: 1px solid #ddd; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <h1>🎫 Códigos QR Generados</h1>
  <div class="info">
    <p><strong>Total de tickets:</strong> ${qrCodes.length}</p>
    <p><strong>Generado:</strong> ${new Date().toLocaleString()}</p>
    <p class="no-print"><strong>Instrucciones:</strong> Ctrl+P para imprimir</p>
  </div>
  <div class="grid">
    ${qrCodes.map(qr => `
      <div class="card">
        <div class="event-name">${qr.eventName}</div>
        <div class="holder-name">${qr.holderName}</div>
        <div class="ticket-id">${qr.id}</div>
        <img src="${qr.qrImageUrl}" alt="QR Code">
        <p style="font-size: 11px; color: #999; margin-top: 10px;">Escanea este código en el evento</p>
      </div>
    `).join('')}
  </div>
</body>
</html>
    `;

    const blob = new Blob([html], { type: 'text/html' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tickets-qr-${Date.now()}.html`;
    link.click();
    window.URL.revokeObjectURL(url);
    
    alert('✅ Archivo HTML descargado - Ábrelo y presiona Ctrl+P para imprimir todo perfecto');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(to bottom right, #dbeafe, #e9d5ff)', padding: '20px' }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', padding: '30px', marginBottom: '30px' }}>
          <h1 style={{ textAlign: 'center', fontSize: '32px', marginBottom: '30px' }}>
            🎫 Generador de Códigos QR (Versión FINAL 2025)
          </h1>

          <div style={{ background: '#dbeafe', border: '2px solid #3b82f6', padding: '20px', borderRadius: '8px', marginBottom: '30px' }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <AlertCircle size={24} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p style={{ fontWeight: 'bold', marginBottom: '10px', fontSize: '16px' }}>¡SISTEMA 100% SEGURO!</p>
                <ol style={{ marginLeft: '20px', lineHeight: '1.8' }}>
                  <li>Pega la URL del validador: https://validar-tickets.netlify.app</li>
                  <li>Pega tu Firebase URL</li>
                  <li>Carga el CSV</li>
                  <li>Pulsa el botón naranja → sube tickets a Firebase</li>
                  <li>INMEDIATAMENTE después ve a Firebase Rules y pon "valid": {'{'}  ".write": false {'}'}</li>
                  <li>Cambia la clave secreta</li>
                  <li>Genera los QRs → descarga HTML e imprime</li>
                </ol>
              </div>
            </div>
          </div>

          {/* 3 campos de configuración */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
            <div>
              <label style={{ display: 'block', fontWeight: '500', marginBottom: '8px' }}>URL del Validador Público</label>
              <input type="text" value={appUrl} onChange={(e) => setAppUrl(e.target.value)} style={{ width: '100%', padding: '12px', border: '2px solid #e5e7eb', borderRadius: '8px' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: '500', marginBottom: '8px' }}>Clave Secreta</label>
              <input type="text" value={secretKey} onChange={(e) => setSecretKey(e.target.value)} style={{ width: '100%', padding: '12px', border: '2px solid #e5e7eb', borderRadius: '8px' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: '500', marginBottom: '8px' }}>Firebase Database URL</label>
              <input type="text" value={firebaseUrl} onChange={(e) => setFirebaseUrl(e.target.value)} style={{ width: '100%', padding: '12px', border: '2px solid #e5e7eb', borderRadius: '8px' }} />
            </div>
          </div>

          {/* Carga CSV */}
          <div style={{ marginBottom: '30px' }}>
            <label style={{ 
              display: 'block',
              width: '100%',
              background: '#3b82f6',
              color: 'white',
              padding: '16px',
              borderRadius: '8px',
              cursor: 'pointer',
              textAlign: 'center',
              fontSize: '18px',
              fontWeight: 'bold',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                <Upload size={24} />
                Seleccionar archivo CSV
              </div>
              <input type="file" accept=".csv" onChange={handleFileUpload} style={{ display: 'none' }} />
            </label>
          </div>

          {/* Lista + botón subir a Firebase */}
          {tickets.length > 0 && (
            <div style={{ marginBottom: '30px' }}>
              <div style={{ background: '#f9fafb', padding: '20px', borderRadius: '8px', border: '2px solid #e5e7eb', marginBottom: '20px' }}>
                <h3 style={{ fontWeight: 'bold', marginBottom: '15px' }}>✅ Tickets Cargados: {tickets.length}</h3>
                <div style={{ maxHeight: '200px', overflowY: 'auto', background: 'white', padding: '15px', borderRadius: '8px' }}>
                  {tickets.map((ticket, i) => (
                    <div key={i} style={{ padding: '8px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 'bold', color: '#3b82f6' }}>{ticket.id}</span>
                      {' - '}<span style={{ fontWeight: '500' }}>{ticket.holderName}</span> ({ticket.eventName})
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={uploadToFirebase}
                disabled={uploading}
                style={{
                  width: '100%',
                  background: uploading ? '#92400e' : '#f59e0b',
                  color: 'white',
                  padding: '18px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '18px',
                  fontWeight: 'bold',
                  cursor: uploading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px'
                }}
              >
                {uploading ? (
                  <>
                    <Loader size={24} style={{ animation: 'spin 1s linear infinite' }} />
                    Subiendo a Firebase...
                  </>
                ) : (
                  <>
                    <UploadCloud size={24} />
                    Subir {tickets.length} tickets válidos a Firebase (whitelist)
                  </>
                )}
              </button>
            </div>
          )}

          {/* Botón generar QRs */}
          <button
            onClick={generateAllQRs}
            disabled={generating || tickets.length === 0}
            style={{
              width: '100%',
              background: tickets.length === 0 ? '#9ca3af' : '#10b981',
              color: 'white',
              padding: '20px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '20px',
              fontWeight: 'bold',
              cursor: tickets.length === 0 ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              marginBottom: '30px'
            }}
          >
            {generating ? (
              <>
                <Loader size={24} style={{ animation: 'spin 1s linear infinite' }} />
                Generando QR Codes...
              </>
            ) : (
              <>
                Generar {tickets.length} Códigos QR
              </>
            )}
          </button>
        </div>

        {/* ==================== RESULTADOS QRs ==================== */}
        {qrCodes.length > 0 && (
          <div style={{ background: 'white', borderRadius: '12px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', padding: '30px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', flexWrap: 'wrap', gap: '15px' }}>
              <h2 style={{ fontSize: '28px', fontWeight: 'bold' }}>
                🎉 Listo! {qrCodes.length} QRs generados
              </h2>
              <button
                onClick={downloadAllAsHTML}
                style={{
                  background: '#3b82f6',
                  color: 'white',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Download size={20} />
                Descargar Todos (HTML para imprimir)
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
              {qrCodes.map((qr, index) => (
                <div key={index} style={{ border: '2px solid #e5e7eb', borderRadius: '8px', padding: '20px', textAlign: 'center', background: '#fafafa' }}>
                  <div style={{ fontFamily: 'monospace', fontWeight: 'bold', fontSize: '14px', color: '#3b82f6', marginBottom: '8px' }}>
                    {qr.id}
                  </div>
                  <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '5px' }}>
                    {qr.eventName}
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '15px' }}>
                    {qr.holderName}
                  </div>
                  <img src={qr.qrImageUrl} alt="QR Code" style={{ width: '100%', marginBottom: '15px' }} />
                  <button
                    onClick={() => downloadQR(qr)}
                    style={{
                      background: '#3b82f6',
                      color: 'white',
                      padding: '10px 20px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '14px',
                      cursor: 'pointer',
                      width: '100%'
                    }}
                  >
                    Descargar PNG
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}} />
    </div>
  );
}

export default App;