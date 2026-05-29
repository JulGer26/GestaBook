/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, Keyboard, AlertCircle } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
  title: string;
  placeholder?: string;
}

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  title,
  placeholder = "Saisissez un code-barres..."
}: BarcodeScannerModalProps) {
  const [manualInput, setManualInput] = useState('');
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [mode, setMode] = useState<'camera' | 'manual'>('camera');
  
  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const elementId = "qr-reader-element";

  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'manual') {
      // Clean up camera if switching to manual
      stopCamera();
      return;
    }

    setScannerError(null);
    setIsCameraActive(false);

    // Give Vite half a breath to render the DOM element before initializing html5Qrcode
    const timer = setTimeout(() => {
      try {
        const scanner = new Html5Qrcode(elementId);
        html5QrcodeRef.current = scanner;

        // Try getting cameras first to ask permission, solve multiple back-camera issues & get IDs
        Html5Qrcode.getCameras()
          .then((cameras) => {
            if (cameras && cameras.length > 0) {
              // Try to find an explicit back or rear camera
              const backCamera = cameras.find(c => 
                c.label.toLowerCase().includes('back') || 
                c.label.toLowerCase().includes('rear') || 
                c.label.toLowerCase().includes('arrière') || 
                c.label.toLowerCase().includes('environnement')
              );
              const deviceId = backCamera ? backCamera.id : cameras[0].id;

              return scanner.start(
                deviceId,
                {
                  fps: 15,
                  qrbox: (w, h) => {
                    const width = Math.min(w * 0.85, 280);
                    const height = Math.min(h * 0.4, 100);
                    return { width: width > 0 ? width : 255, height: height > 0 ? height : 100 };
                  }
                },
                (decodedText) => {
                  onScan(decodedText.trim());
                  onClose();
                },
                () => {}
              );
            } else {
              // Fallback directly to environment constraint if getCameras returned none
              return scanner.start(
                { facingMode: "environment" },
                {
                  fps: 15,
                  qrbox: (w, h) => {
                    const width = Math.min(w * 0.85, 280);
                    const height = Math.min(h * 0.4, 100);
                    return { width: width > 0 ? width : 255, height: height > 0 ? height : 100 };
                  }
                },
                (decodedText) => {
                  onScan(decodedText.trim());
                  onClose();
                },
                () => {}
              );
            }
          })
          .then(() => {
            setIsCameraActive(true);
          })
          .catch((err) => {
            console.warn("Camera start or discovery failed, trying simple direct fallback:", err);
            // Barebones fallback without complex box sizing or aspect ratio constraints
            scanner.start(
              { facingMode: "environment" },
              { fps: 15 },
              (decodedText) => {
                onScan(decodedText.trim());
                onClose();
              },
              () => {}
            )
            .then(() => {
              setIsCameraActive(true);
            })
            .catch((finalErr) => {
              console.error("Camera fully blocked or unavailable:", finalErr);
              setScannerError("Impossible d'accéder à l'appareil photo. Veuillez autoriser l'accès à la caméra dans les paramètres réseau de votre navigateur ou charger l'adresse par HTTPS.");
              setIsCameraActive(false);
              setMode('manual');
            });
          });

      } catch (err: any) {
        console.error("Scanner exception:", err);
        setScannerError(err.message || "Erreur de chargement du lecteur photo.");
        setMode('manual');
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [isOpen, mode]);

  const stopCamera = () => {
    if (html5QrcodeRef.current) {
      if (html5QrcodeRef.current.isScanning) {
        html5QrcodeRef.current.stop()
          .then(() => {
            html5QrcodeRef.current = null;
            setIsCameraActive(false);
          })
          .catch((err) => {
            console.error("Failed to stop scanner cleanly:", err);
          });
      } else {
        html5QrcodeRef.current = null;
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualInput.trim()) {
      onScan(manualInput.trim());
      setManualInput('');
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="relative w-full max-w-md overflow-hidden bg-white shadow-2xl rounded-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-slate-800 text-base">{title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">Scannez ou saisissez manuellement la référence</p>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-xl transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Selector */}
        <div className="flex bg-slate-100 p-1 mx-4 mt-4 rounded-xl">
          <button
            onClick={() => setMode('camera')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
              mode === 'camera'
                ? 'bg-white text-slate-800 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Camera className="w-4 h-4" />
            Scanner Photo
          </button>
          <button
            onClick={() => setMode('manual')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
              mode === 'manual'
                ? 'bg-white text-slate-800 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Keyboard className="w-4 h-4" />
            Saisie Manuelle
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-center min-h-[280px]">
          {mode === 'camera' ? (
            <div className="relative flex flex-col items-center justify-center">
              <div 
                id={elementId} 
                className="w-full max-w-xs overflow-hidden rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 aspect-video flex items-center justify-center relative"
              >
                {!isCameraActive && !scannerError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-50">
                    <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-slate-800 animate-spin" />
                    <p className="text-xs text-slate-500">Démarrage du flux caméra...</p>
                  </div>
                )}
                
                {scannerError && (
                  <div className="absolute inset-0 p-4 flex flex-col items-center justify-center gap-2 bg-rose-50 text-center">
                    <AlertCircle className="w-8 h-8 text-rose-500" />
                    <p className="text-xs text-rose-700 font-medium leading-relaxed">{scannerError}</p>
                  </div>
                )}
              </div>

              {isCameraActive && (
                <div className="mt-4 flex flex-col items-center gap-2 text-center">
                  <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 rounded-full border border-emerald-100 text-xs text-emerald-700 font-medium animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Visée Active
                  </div>
                  <p className="text-xs text-slate-500 max-w-[280px]">
                    Placez le code-barres de l'ouvrage au centre de l'écran pour une détection automatique.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Identifiant / Code-barres</label>
                <div className="relative">
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder={placeholder}
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 text-slate-800 font-mono transition-all"
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 text-xs">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 font-medium text-slate-500 hover:bg-slate-50 rounded-xl transition-all"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!manualInput.trim()}
                  className="px-5 py-2.5 font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-xl disabled:bg-slate-200 disabled:text-slate-400 shadow-xs cursor-pointer select-none transition-all"
                >
                  Valider
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
