import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, KeyboardEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  ImagePlus,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Recycle,
  ScanSearch,
} from "lucide-react";
import type { WasteAnalysis } from "./lib/api";
import { analyzeWasteImage } from "./lib/wasteVision";

const MAX_FILE_SIZE = 6 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusLabel(status: WasteAnalysis["status"]) {
  switch (status) {
    case "recyclable": return "Check local acceptance";
    case "special-handling": return "Special handling";
    case "reuse-first": return "Consider reuse first";
    case "not-e-waste": return "Not e-waste";
    default: return "Not sure yet";
  }
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<WasteAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const previewUrlRef = useRef<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      previewUrlRef.current = null;
      return;
    }
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      if (previewUrlRef.current === url) previewUrlRef.current = null;
    };
  }, [file]);

  const setSelectedFile = (nextFile?: File) => {
    if (!nextFile) return;
    requestIdRef.current += 1;
    setLoading(false);
    setFileError("");
    setRequestError("");
    setAnalysis(null);
    if (!ACCEPTED_TYPES.includes(nextFile.type)) {
      setFile(null);
      setFileError("Choose a JPG, PNG, or WebP image. Other file types cannot be analyzed.");
      return;
    }
    if (nextFile.size > MAX_FILE_SIZE) {
      setFile(null);
      setFileError("This image is over 6 MB. Choose a smaller photo to continue.");
      return;
    }
    setFile(nextFile);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    setSelectedFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    setSelectedFile(event.dataTransfer.files[0]);
  };

  const openFilePicker = () => inputRef.current?.click();

  const handleDropzoneKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openFilePicker();
    }
  };

  const submitAnalysis = async () => {
    if (!file || loading) return;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setRequestError("");
    setAnalysis(null);
    try {
      const result = await analyzeWasteImage(file);
      if (requestIdRef.current === requestId) setAnalysis(result);
    } catch (error) {
      if (requestIdRef.current === requestId) {
        setRequestError(error instanceof Error ? error.message : "We couldn't analyze this photo. Please try again.");
      }
    } finally {
      if (requestIdRef.current === requestId) setLoading(false);
    }
  };

  const reset = () => {
    requestIdRef.current += 1;
    setFile(null);
    setAnalysis(null);
    setLoading(false);
    setRequestError("");
    setFileError("");
    setDragging(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const needsCaution = analysis?.confidence === "low"
    || analysis?.category === "Uncertain"
    || analysis?.status === "uncertain";

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="ReLoop home">
          <span className="brand-mark"><Recycle size={20} strokeWidth={2.3} /></span>
          <span>
            <span className="brand-name">re<span>loop</span></span>
            <span className="brand-tag">A clearer next step</span>
          </span>
        </a>
        <div className="header-note"><ShieldCheck size={16} /> Practical guidance, not a pickup service</div>
      </header>

      <main className="page-wrap">
        <section className="intro" aria-labelledby="page-title">
          <div>
            <div className="eyebrow"><span className="eyebrow-bar" /> HOUSEHOLD E-WASTE GUIDE</div>
            <h1 id="page-title">A better next step for <em>old tech.</em></h1>
          </div>
          <p className="intro-copy">
            Photograph an item and ReLoop will help you understand what it might be
            and how to handle it <strong>more thoughtfully.</strong>
          </p>
        </section>

        <section className="workspace" aria-label="Photo analysis">
          <div className="upload-panel">
            <div className="panel-heading">
              <h2>Start with a photo</h2>
              <span className="panel-index">01</span>
            </div>
            <p className="panel-intro">Include the whole item and visible labels. The general model may recognize common devices, but cannot verify recyclability.</p>

            <div
              className={`dropzone ${file ? "has-image" : ""} ${dragging ? "dragging" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={file ? "Choose a different item photo" : "Choose or drop an item photo"}
              onClick={openFilePicker}
              onKeyDown={handleDropzoneKey}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
              }}
              onDrop={handleDrop}
            >
              <input
                ref={inputRef}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onClick={(event) => event.stopPropagation()}
                onChange={handleInputChange}
                aria-label="Choose an image of an item"
              />
              {file && previewUrl ? (
                <>
                  <img className="preview-image" src={previewUrl} alt={`Preview of ${file.name}`} />
                  <div className="preview-shade">
                    <span>{file.name}</span>
                    <small>{formatBytes(file.size)} · Change photo</small>
                  </div>
                </>
              ) : (
                <>
                  <span className="drop-icon"><ImagePlus size={23} /></span>
                  <span className="drop-title">Drop a photo here</span>
                  <span className="drop-sub">or choose an image from your device</span>
                  <span className="browse-link"><Camera size={14} /> Choose a photo</span>
                </>
              )}
            </div>
            {fileError && <div className="file-error" role="alert"><AlertCircle size={15} />{fileError}</div>}
            <div className="format-note"><Check size={13} /> JPG, PNG, or WebP <span>·</span> up to 6 MB</div>

            <div className="privacy-note">
              <LockKeyhole size={16} />
              <span><strong>Your photo stays in this browser.</strong> The model runs on your device and ReLoop does not upload or store the image. Model files load from Hugging Face on first use.</span>
            </div>

            <div className="action-row">
              <button className="analyze-button" type="button" onClick={submitAnalysis} disabled={!file || loading}>
                {loading ? <><LoaderCircle size={16} className="loading-mark-icon" /> Looking closely…</> : <><ScanSearch size={16} /> Get item guidance <ArrowRight size={15} /></>}
              </button>
              {(file || analysis || requestError || fileError) && (
                <button className="reset-button" type="button" onClick={reset} aria-label="Start over">
                  <RotateCcw size={15} /><span>Start over</span>
                </button>
              )}
            </div>
            <p className="submit-hint">{loading ? "First use may take longer while model files load." : "No account needed. Advice only — no collections or pickups."}</p>
          </div>

          <div className="result-panel" aria-live="polite" aria-busy={loading}>
            {loading ? <LoadingState />
              : requestError ? <ErrorState message={requestError} onRetry={submitAnalysis} />
                : analysis ? <AnalysisResult analysis={analysis} needsCaution={needsCaution} />
                  : <EmptyState />}
          </div>
        </section>

        <section className="below-fold" aria-label="How ReLoop works">
          <article className="info-card">
            <span className="info-icon"><Leaf size={17} /></span>
            <div><h3>Thoughtful, not prescriptive</h3><p>Items and local programs vary. Use this as a starting point, then confirm handling with your local waste authority or a qualified recycler.</p></div>
          </article>
          <article className="info-card">
            <span className="info-icon"><CircleHelp size={17} /></span>
            <div><h3>AI can get it wrong</h3><p>The general object model is not trained to verify e-waste or recyclability. Its score is not measured accuracy, and no 95% claim has been validated.</p></div>
          </article>
        </section>

        <footer className="footer">
          <strong>ReLoop</strong>
          <span>Useful directions for a more circular everyday.</span>
          <span className="footer-note"><ShieldCheck size={13} /> Guidance only · no physical handling</span>
        </footer>
      </main>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="result-empty">
      <div className="empty-art"><Recycle size={39} strokeWidth={1.4} /></div>
      <h2 className="empty-title">Your guidance will show up here</h2>
      <p className="empty-copy">Add a photo to get a visual read on the item, possible handling status, and practical next steps.</p>
      <span className="empty-tip"><Sparkles size={14} /> Clear light helps the model see more</span>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="loading-state" role="status">
      <div className="loading-title"><span className="loading-mark"><ScanSearch size={15} /></span> Taking a closer look</div>
      <p className="loading-copy">Checking visible details and preparing practical guidance…</p>
      <div className="skeleton-line wide" />
      <div className="skeleton-line medium" />
      <div className="skeleton-block" />
      <div className="skeleton-line wide" />
      <div className="skeleton-line short" />
      <span className="sr-only">Analyzing image. Please wait.</span>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error-state" role="alert">
      <span className="error-symbol"><AlertCircle size={21} /></span>
      <h3>We couldn’t finish the analysis</h3>
      <p>{message}</p>
      <button className="retry-button" type="button" onClick={onRetry}><RotateCcw size={13} /> Try again</button>
    </div>
  );
}

function AnalysisResult({ analysis, needsCaution }: { analysis: WasteAnalysis; needsCaution: boolean }) {
  const confidenceLabel = analysis.confidence === "high" ? "Strong object match"
    : analysis.confidence === "medium" ? "Possible object match" : "Weak object match";
  const statusClass = analysis.status.replaceAll(" ", "-");

  return (
    <article className="result-content">
      <div className="result-topline">
        <span className="section-label"><ClipboardCheck size={14} /> YOUR ITEM GUIDE</span>
        <span className={`confidence ${analysis.confidence} ${needsCaution ? "uncertain" : ""}`}><span aria-hidden="true">●</span>{confidenceLabel}</span>
      </div>
      <h2 className="result-title">{analysis.itemName}</h2>
      <p className="category-line">{analysis.category}</p>
      <div className="status-row"><span className={`status-pill status-${statusClass}`}>{statusLabel(analysis.status)}</span></div>

      {needsCaution && (
        <div className="low-confidence-callout" role="note">
          <AlertTriangle size={15} />
          <span><strong>This identification is uncertain.</strong> Treat the suggestion as a starting point only. Check labels or ask a local waste authority before handling or disposing of the item.</span>
        </div>
      )}

      <div className="section-divider" />
      <section>
        <h3 className="detail-heading"><ScanSearch size={14} /> What I can see</h3>
        <p className="what-copy">{analysis.whatISee}</p>
      </section>

      <div className="section-divider" />
      <section>
        <h3 className="detail-heading"><ArrowRight size={14} /> Safer next steps</h3>
        {analysis.nextSteps.length > 0 ? (
          <ol className="steps-list">
            {analysis.nextSteps.map((step, index) => (
              <li key={`${index}-${step}`}><span className="step-num">{index + 1}</span><span>{step}</span></li>
            ))}
          </ol>
        ) : <p className="what-copy">No specific steps were returned. Contact your local waste authority before proceeding.</p>}
      </section>

      {analysis.safetyNotes.length > 0 && (
        <>
          <div className="section-divider" />
          <section>
            <h3 className="detail-heading"><AlertTriangle size={14} /> Safety notes</h3>
            <div className="warning-list">
              {analysis.safetyNotes.map((note, index) => <div className="warning-item" key={`${index}-${note}`}><AlertTriangle size={13} /><span>{note}</span></div>)}
            </div>
          </section>
        </>
      )}

      <div className="destination-box">
        <h3 className="detail-heading"><MapPin size={14} /> Where to check</h3>
        <p>{analysis.whereToTake}</p>
        <div className="location-note"><ChevronRight size={13} /><span>{analysis.locationNote}</span></div>
      </div>

      <div className="guidance-footer">
        <ShieldCheck size={15} />
        <span><strong>Guidance only.</strong> ReLoop does not handle items or arrange collection. Confirm local rules and the receiving facility’s requirements before taking anything there.</span>
      </div>
    </article>
  );
}

export default App;
