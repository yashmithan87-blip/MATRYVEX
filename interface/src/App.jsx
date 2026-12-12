import { useEffect, useRef, useState } from "react";
import { languages, translate } from "./translations";
import { offlineMaterials } from "./offlineMaterials";
import "./App.css";

const API = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const materials = [
  "Sugarcane Bagasse", "Rice Straw", "Wheat Straw", "Coconut Husk",
  "Banana Pseudostem", "Groundnut Shell", "Corn Cob", "Coffee Husk"
];

const roles = [
  { id: "Farmers", icon: "🌾", title: "Farmer", description: "Find value in crop residues, list available materials and connect with potential buyers.", tools: ["Waste Scanner", "Material Library", "MATRYVEX Connect"] },
  { id: "Researchers", icon: "🔬", title: "Researcher", description: "Explore material properties, scientific knowledge and research opportunities.", tools: ["Material Library", "Next-Life Engine", "Regional Intelligence"] },
  { id: "Students", icon: "🎓", title: "Student", description: "Learn about agricultural residues, sustainability and project opportunities.", tools: ["Material Library", "Waste Scanner", "Next-Life Engine"] },
  { id: "Entrepreneurs", icon: "💡", title: "Entrepreneur", description: "Explore product pathways, startup concepts and potential raw-material sources.", tools: ["Next-Life Engine", "Material Library", "MATRYVEX Connect"] },
  { id: "Industries", icon: "🏭", title: "Industrial Professional", description: "Explore agricultural raw materials and connect with potential suppliers.", tools: ["MATRYVEX Connect", "Material Library", "Waste Scanner"] }
];

const navItems = [
  ["⌂", "Dashboard"], ["◉", "Waste Scanner"], ["▦", "Material Library"],
  ["⚙", "Next-Life Engine"], ["◎", "Regional Intelligence"], ["↔", "MATRYVEX Connect"], ["♫", "Voice Assistant"]
];

function BrandMark({ large = false }) {
  return (
    <div className={`brand-mark ${large ? "brand-mark-large" : ""}`} aria-label="MATRYVEX logo">
      <svg viewBox="0 0 100 100" role="img" aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="3" />
        <path d="M50 76V37M50 53C28 53 22 37 23 23c17 0 29 7 27 30ZM50 62c22 0 29-14 27-29-17 0-29 7-27 29Z" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M34 72h32" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
      </svg>
    </div>
  );
}

function App() {
  const [stage, setStage] = useState("splash");
  const [languageReturnStage, setLanguageReturnStage] = useState("roles");
  const [language, setLanguage] = useState(() => localStorage.getItem("matryvex-language") || "English");
  const [active, setActive] = useState("Dashboard");
  const [material, setMaterial] = useState("Sugarcane Bagasse");
  const [category, setCategory] = useState(() => localStorage.getItem("matryvex-role") || "");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState("");
  const [scannerStatus, setScannerStatus] = useState("");
  const [scannerConfidence, setScannerConfidence] = useState(null);
  const [scannerReason, setScannerReason] = useState("");
  const [scannerNeedsReview, setScannerNeedsReview] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const [assistantQuestion, setAssistantQuestion] = useState("");
  const [assistantAnswer, setAssistantAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const t = (source) => translate(language, source);
  const rtlLanguages = new Set(["Urdu", "Sindhi", "Kashmiri"]);
  useEffect(() => {
    const rtl = rtlLanguages.has(language);
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.documentElement.lang = ({
      English: "en", Assamese: "as", Bengali: "bn", Bodo: "brx", Dogri: "doi",
      Gujarati: "gu", Hindi: "hi", Kannada: "kn", Kashmiri: "ks", Konkani: "kok",
      Maithili: "mai", Malayalam: "ml", Manipuri: "mni", Marathi: "mr", Nepali: "ne",
      Odia: "or", Punjabi: "pa", Sanskrit: "sa", Santali: "sat", Sindhi: "sd",
      Tamil: "ta", Telugu: "te", Urdu: "ur"
    })[language] || "en";
  }, [language]);

  async function startCamera() {
    setCameraError("");
    setCapturedImage("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is unavailable. Open MATRYVEX on localhost or HTTPS, or upload a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      setCameraError(err.name === "NotAllowedError" ? "Camera permission was denied. Allow camera access in your browser settings." : "Unable to open the camera. Check that it is connected and not being used by another app.");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    setCapturedImage(canvas.toDataURL("image/jpeg", 0.88));
    stopCamera();
  }

  function handlePhotoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setCameraError("Please choose an image file."); return; }
    const reader = new FileReader();
    reader.onload = () => setCapturedImage(String(reader.result));
    reader.readAsDataURL(file);
    setCameraError("");
    stopCamera();
  }

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function analyseMaterial() {
    setLoading(true);
    setError("");
    setResult(null);
    setScannerConfidence(null);
    setScannerReason("");
    setScannerNeedsReview(false);

    try {
      if (capturedImage) {
        setScannerStatus("identifying");

        const imageBlob = await (await fetch(capturedImage)).blob();
        const formData = new FormData();
        formData.append("file", imageBlob, "matryvex-scan.jpg");

        const response = await fetch(`${API}/api/scanner/identify`, {
          method: "POST",
          body: formData
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.detail || "Automatic image recognition is unavailable.");
        }

        setScannerStatus(data.status || "identified");
        setScannerConfidence(typeof data.confidence === "number" ? data.confidence : null);
        setScannerReason(data.reason || data.note || "");
        setScannerNeedsReview(data.status === "review_required" || !data.material);

        const identifiedMaterial = data.material || data.suggested_material;
        if (materials.includes(identifiedMaterial)) {
          setMaterial(identifiedMaterial);
        }

        setResult(data);
      } else {
        setScannerStatus("manual");

        const response = await fetch(`${API}/api/materials/${encodeURIComponent(material)}/next-life`);
        if (!response.ok) throw new Error("API_UNAVAILABLE");

        setResult(await response.json());
      }
    } catch (err) {
      if (capturedImage) {
        setScannerStatus("unavailable");
        setScannerNeedsReview(true);
        setError(err.message || "Image recognition failed. Please select the material manually.");
      } else {
        const local = offlineMaterials[material];

        if (local) {
          setResult({
            success: true,
            material,
            properties: local.properties,
            recommendations: local.recommendations,
            offline: true
          });
        } else {
          setError(t("Material information could not be retrieved."));
        }
      }
    } finally {
      setLoading(false);
    }
  }

  const speechLanguage = ({ English:"en-IN", Assamese:"as-IN", Bengali:"bn-IN", Gujarati:"gu-IN", Hindi:"hi-IN", Kannada:"kn-IN", Malayalam:"ml-IN", Marathi:"mr-IN", Nepali:"ne-NP", Odia:"or-IN", Punjabi:"pa-IN", Tamil:"ta-IN", Telugu:"te-IN", Urdu:"ur-IN", Sanskrit:"hi-IN", Kashmiri:"ur-IN", Sindhi:"sd-IN", Konkani:"kok-IN", Maithili:"hi-IN", Bodo:"hi-IN", Dogri:"hi-IN", Manipuri:"mni-IN", Santali:"sat-IN" })[language] || "en-IN";

  function answerLocally(question) {
    const q = question.toLowerCase();
    const found = materials.find((name) => q.includes(name.toLowerCase()));
    const selected = found || material;
    const info = offlineMaterials[selected];
    let answer;
    if (/hello|hi\b|namaste|\u0ca8\u0cae\u0cb8\u0ccd\u0c95\u0cbe\u0cb0/.test(q)) {
      answer = `Hello! I am the MATRYVEX assistant. You can ask me about agricultural residues, material properties, possible applications, or how farmers may create value from them.`;
    } else if (/what can you do|help|\u0cb8\u0cb9\u0cbe\u0caf/.test(q)) {
      answer = `I can provide offline reference information about eight crop residues: ${materials.join(", ")}. Ask about one material, its properties, or possible next-life applications.`;
    } else if (/revenue|income|earn|price|\u0c86\u0ca6\u0cbe\u0caf/.test(q)) {
      answer = `MATRYVEX can help farmers explore value-added pathways and connect with potential buyers. Actual income depends on material quality, quantity, transport, processing costs, and local demand. The current prototype does not calculate verified market prices or guarantee revenue.`;
    } else if (/application|use|product|next life|\u0cac\u0cb3\u0c95\u0cc6/.test(q) && info) {
      answer = `${selected} may have these possible next-life pathways: ${(info.recommendations || []).join(", ")}. These are potential uses, not guaranteed outcomes; testing and local feasibility checks are needed.`;
    } else if (/property|properties|material|about|what is|\u0c97\u0cc1\u0ca3\u0cb2\u0c95\u0ccd\u0cb7\u0ca3/.test(q) && info) {
      answer = `${selected}. Reference properties: ${(info.properties || []).join(", ")}. Ask me about possible applications for this material too.`;
    } else if (info) {
      answer = `${selected}: properties include ${(info.properties || []).join(", ")}. Possible applications include ${(info.recommendations || []).join(", ")}. This is built-in reference information, available without the Python API.`;
    } else {
      answer = `I can answer from the built-in MATRYVEX reference library about ${materials.join(", ")}. Please mention a material name or ask about its properties, applications, or farmer value pathways.`;
    }
    setAssistantAnswer(answer);
    setVoiceNotice("Answer generated from the built-in local MATRYVEX reference. No network request was made.");
    return answer;
  }

  function askAssistant(event) {
    event?.preventDefault();
    const question = assistantQuestion.trim();
    if (!question) return;
    answerLocally(question);
  }

  function speakAnswer() {
    if (!assistantAnswer) return;
    if (!("speechSynthesis" in window)) {
      setVoiceNotice("Speech output is not available in this browser. You can still read the answer.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(assistantAnswer);
    utterance.lang = speechLanguage;
    const voices = window.speechSynthesis.getVoices();
    const localVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith(speechLanguage.slice(0, 2).toLowerCase()) && voice.localService);
    if (localVoice) utterance.voice = localVoice;
    utterance.onstart = () => setVoiceNotice(localVoice ? "Speaking with an installed device voice." : "Speaking with the browser's available voice. Offline availability depends on your device's installed language voices.");
    utterance.onerror = () => setVoiceNotice("The device could not play this language. Install an offline voice for this language in your device settings.");
    window.speechSynthesis.speak(utterance);
  }

  function startListening() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceNotice("This browser does not provide speech recognition. Use the text box; offline microphone recognition needs a bundled on-device language model.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = speechLanguage;
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onstart = () => { setListening(true); setVoiceNotice("Listening. Browser speech recognition may require an online service; offline operation is not guaranteed."); };
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        setAssistantQuestion(transcript);
        setListening(false);
        if (transcript.trim()) answerLocally(transcript);
      };
      recognition.onerror = (event) => { setListening(false); setVoiceNotice(`Microphone recognition error: ${event.error}. You can type your question instead.`); };
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch (error) {
      setListening(false);
      setVoiceNotice("Could not start microphone recognition. Check microphone permission and try again.");
    }
  }

  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    window.speechSynthesis?.cancel?.();
  }, []);

  function chooseRole(role) {
    setCategory(role);
    localStorage.setItem("matryvex-role", role);
    setActive("Dashboard");
    setStage("workspace");
  }

  function openLanguage(returnTo) {
    setLanguageReturnStage(returnTo);
    setStage("language");
  }

  function chooseLanguage(value) {
    setLanguage(value);
    localStorage.setItem("matryvex-language", value);
  }

  const selectedRole = roles.find((role) => role.id === category) || roles[0];

  if (stage === "splash") {
    return (
      <div className="entry-screen splash-screen">
        <div className="splash-orbit orbit-one" /><div className="splash-orbit orbit-two" />
        <div className="splash-content">
          <BrandMark large />
          <p className="splash-kicker">{t("AGRICULTURAL INTELLIGENCE")}</p>
          <h1>MATRYVEX</h1>
          <p className="splash-tagline">{t("Know the Material. Discover Its Next Life.")}</p>
          <div className="splash-rule" />
          <p className="splash-description">{t("Turning agricultural residues into sustainable opportunities.")}</p>
          <button className="primar-button " onClick={() => { setActive("Dashboard"); setLanguageReturnStage("roles"); setStage("language"); }}>{t("Explore materials")} <span>→</span></button>
        </div>
        <span className="splash-footer">{t("SCAN · UNDERSTAND · REIMAGINE")}</span>
      </div>
    );
  }

  if (stage === "language") {
    return (
      <div className="entry-screen light-entry">
        <div className="entry-panel language-panel">
          <BrandMark />
          <span className="eyebrow">{t("WELCOME TO MATRYVEX")}</span>
          <h1>{t("Choose your language")}</h1>
          <p className="panel-description">{t("Select the language you are most comfortable using.")}</p>
          <div className="language-grid">
            {languages.map(([label, value]) => (
              <button key={value} className={`language-option ${language === value ? "chosen" : ""}`} onClick={() => chooseLanguage(value)}>
                <span>{label}</span><small>{value}</small>{language === value && <b>✓</b>}
              </button>
            ))}
          </div>
          <p className="language-note">{t("Language preference is saved on this device.")}</p>
          <button className="entry-primary" onClick={() => setStage(languageReturnStage)}>{t("Continue")} <span>→</span></button>
        </div>
      </div>
    );
  }

  if (stage === "roles") {
    return (
      <div className="entry-screen light-entry role-entry">
        <div className="role-entry-head">
          <BrandMark />
          <span className="eyebrow">{t("ONE PLATFORM · FIVE PERSPECTIVES")}</span>
          <h1>{t("How will you use MATRYVEX?")}</h1>
          <p>{t("Choose your field to enter a workspace designed around your needs.")}</p>
        </div>
        <div className="role-grid">
          {roles.map((role) => (
            <button className="role-card" key={role.id} onClick={() => chooseRole(role.id)}>
              <span className="role-icon">{role.icon}</span>
              <h2>{t(role.title)}</h2>
              <p>{t(role.description)}</p>
              <span className="role-link">{t("Enter workspace")} <b>→</b></span>
            </button>
          ))}
        </div>
        <button className="text-button" onClick={() => openLanguage("roles")}>→ {t("SYSTEM ACTIVE")}</button>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <div><h2>MATRYVEX</h2><span>{t("AGRICULTURAL INTELLIGENCE")}</span></div>
        </div>
        <div className="nav-label">{t("YOUR WORKSPACE")}</div>
        <div className="role-chip">{selectedRole.icon} {t(selectedRole.title)}</div>
        <nav>
          {navItems.map(([icon, name]) => (
            <button key={name} className={`nav-item ${active === name ? "active" : ""}`} onClick={() => { setActive(name); if (name === "Waste Scanner") setResult(null); }}>
              <span>{icon}</span>{t(name)}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="eco-card"><span>♻️</span><h3>{t("Give waste a new purpose.")}</h3><p>{t("Explore possibilities. Create value. Support sustainability.")}</p></div>
          <div className="version">MATRYVEX · PROTOTYPE 1.0</div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><span className="breadcrumb">MATRYVEX / {selectedRole.title.toUpperCase()}</span><h3>{t(active)}</h3></div>
          <div className="topbar-right">
            <span className="status-dot" /><span>{t("Local API")}</span>
            <button className="language-pill" onClick={() => openLanguage("workspace")}>🌐 {language}</button>
            <button className="change-role" onClick={() => setStage("roles")}>{t("Change field")}</button>
            <div className="profile-avatar">M</div>
          </div>
        </header>

        <div className="content">
          {active === "Dashboard" && (
            <>
<section className="welcome-banner">
  <div className="welcome-text">
    <span className="eyebrow">{t("YOUR MATRYVEX WORKSPACE")}</span>
    <h1>{t("Every residue")}<br />has a <em>{t("next life.")}</em></h1>
    <p>{t(selectedRole.description)} {t("Discover material information, possible applications and sustainable opportunities.")}</p>
    <button
      className="primary-button"
      onClick={() => {
        setActive("Waste Scanner");
        setStage("workspace");
      }}
    >
      {t("Explore materials")} <span>?</span>
    </button>
  </div>
  <div className="welcome-art">
    <div className="art-circle">
      <span>??</span><span>??</span><span>??</span>
    </div>
    <div className="art-caption">
      <strong>{t("FROM RESIDUE TO RESOURCE")}</strong>
      <span>{t("Explore a circular future")}</span>
    </div>
  </div>
</section><section className="section-heading"><div><span className="eyebrow">{t("TOOLS FOR") } {t(selectedRole.title).toUpperCase()}</span><h2>{t("Your workspace")}</h2></div><span className="live-badge">●Ã‚Â {t("SYSTEM ACTIVE")}</span></section>
              <section className="feature-grid">
                {selectedRole.tools.map((tool, index) => (
                  <button className="feature-card" key={tool} onClick={() => setActive(tool)}>
                    <div className={`feature-icon ${["green", "gold", "blue"][index]}`}>{["◉", "▦", "⚙"][index]}</div>
                    <h3>{t(tool)}</h3>
                    <p>{t(tool === "Waste Scanner" ? "Explore an agricultural residue and retrieve its material information." : tool === "Material Library" ? "Browse the eight agricultural residues in the MATRYVEX database." : tool === "Next-Life Engine" ? "Discover potential next-life applications for crop residues." : tool === "MATRYVEX Connect" ? "Explore the planned supplier and industry connection ecosystem." : "Explore regional agricultural knowledge and information.")}</p>
                    <span>{t("Open module")} →</span>
                  </button>
                ))}
              </section>
              <div className="dashboard-footnote">{t("Your selected field:")} <strong>{t(selectedRole.title)}</strong>. {t("Shared MATRYVEX tools remain available from the navigation.")}</div>
            </>
          )}

          {active === "Waste Scanner" && (
            <section className="workspace-panel">
              <span className="eyebrow">{t("MATERIAL EXPLORATION")}</span><h1>{t("Agricultural Waste Scanner")}</h1>
              <p className="panel-description">{t("Select a crop residue to retrieve its material information and possible next-life applications.")}</p>
              <div className="scanner-box">
                <div className="scanner-symbol">◎</div><h2>{t("Scan agricultural residue")}</h2>
                <p>{t("Take a photo using your device camera or upload an existing image.")}</p>
                <div className="camera-actions">
                  <button type="button" className="primary-button" onClick={cameraActive ? capturePhoto : startCamera}>{cameraActive ? t("Capture Photo") : t("Open Camera")}</button>
                  {cameraActive && <button type="button" className="secondary-button" onClick={stopCamera}>{t("Close Camera")}</button>}
                  <label className="upload-photo-button" htmlFor="scanner-photo">{t("Upload Photo")}</label>
                  <input id="scanner-photo" type="file" accept="image/*" capture="environment" onChange={handlePhotoUpload} />
                </div>
                {cameraActive && <video ref={videoRef} className="camera-preview" autoPlay playsInline muted />}
                {capturedImage && <div className="captured-photo-wrap"><img className="captured-photo" src={capturedImage} alt="Captured agricultural residue" /><button type="button" className="secondary-button" onClick={() => setCapturedImage("")}>{t("Remove Photo")}</button></div>}
                {cameraError && <div className="error-message">{t(cameraError)}</div>}
                <p className="scanner-note">
                  {capturedImage
                    ? "Photo ready. Select Analyse Material to identify the agricultural residue."
                    : "Capture or upload a photo for automatic material identification, or select a material manually."}
                </p>
                {scannerStatus === "identifying" && (
                  <div className="analysis-result">
                    <p>MATRYVEX AI is examining your image. Please wait...</p>
                  </div>
                )}
                {scannerStatus === "identified" && (
                  <div className="analysis-result">
                    <span className="live-badge">AI IDENTIFICATION SUCCESSFUL</span>
                    <h2>{material}</h2>
                    {scannerConfidence !== null && (
                      <p>Estimated confidence: {(scannerConfidence * 100).toFixed(0)}%</p>
                    )}
                    {scannerReason && <p className="result-note">{scannerReason}</p>}
                  </div>
                )}
                {scannerStatus === "review_required" && (
                  <div className="analysis-result">
                    <span className="live-badge">MANUAL CONFIRMATION REQUIRED</span>
                    <p>{scannerReason || "MATRYVEX could not confidently identify this material. Please choose the correct material below."}</p>
                    {scannerConfidence !== null && (
                      <p>Estimated confidence: {(scannerConfidence * 100).toFixed(0)}%</p>
                    )}
                  </div>
                )}
                {scannerStatus === "unavailable" && (
                  <div className="error-message">
                    Automatic identification is currently unavailable. Please select the material manually.
                  </div>
                )}
                <label htmlFor="material-select">{t("SELECT MATERIAL")}</label>
                <select id="material-select" value={material} onChange={(e) => { setMaterial(e.target.value); setResult(null); setError(""); }}>
                  {materials.map((item) => <option key={item}>{item}</option>)}
                </select>
                <button className="primary-button analyse-button" onClick={analyseMaterial} disabled={loading}>{loading ? t("Analysing...") : t("Analyse Material →")}</button>
                {error && <div className="error-message">{t(error)}</div>}
                {result && result.material && <div className="analysis-result">
                  <span className="live-badge">{t("✓ ANALYSIS SUCCESSFUL")}</span>{result.offline && <p className="result-note">{t("Offline reference result: shown from the built-in MATRYVEX database.")}</p>}<h2>{result.material}</h2>
                  <h3>{t("Material Properties")}</h3><div className="tag-list">{(result.properties || []).map((property) => <span key={property}>{property}</span>)}</div>
                  <h3>{t("Possible Next-Life Applications")}</h3><div className="recommendation-list">{(result.recommendations || []).map((option, index) => <div key={option}><span>{String(index + 1).padStart(2, "0")}</span>{option}</div>)}</div>
                  <p className="result-note">{t("These are potential applications, not guaranteed processing outcomes. Material testing and local feasibility assessment are necessary.")}</p>
                </div>}
              </div>
            </section>
          )}

          {active === "Voice Assistant" && (
            <section className="workspace-panel voice-assistant-panel">
              <span className="eyebrow">{t("MATRYVEX LOCAL KNOWLEDGE")}</span>
              <h1>{t("Voice Assistant")}</h1>
              <p className="panel-description">Ask about crop residues, material properties, possible applications and farmer value pathways. The reference answers are generated locally from the built-in MATRYVEX data.</p>
              <div className="voice-status-row"><span className="voice-status-dot" /> Local knowledge available · {language}</div>
              <form className="voice-question-form" onSubmit={askAssistant}>
                <label htmlFor="assistant-question">{t("YOUR QUESTION")}</label>
                <textarea id="assistant-question" value={assistantQuestion} onChange={(event) => setAssistantQuestion(event.target.value)} placeholder="Example: What can I do with rice straw?" rows="3" />
                <div className="voice-controls">
                  <button className="primary-button" type="submit">{t("Ask MATRYVEX")}</button>
                  <button className="secondary-button" type="button" onClick={startListening} disabled={listening}>{listening ? "Listening..." : "Speak question"}</button>
                  {listening && <button className="secondary-button" type="button" onClick={() => recognitionRef.current?.stop?.()}>{t("Stop")}</button>}
                </div>
              </form>
              {assistantAnswer && <div className="assistant-answer"><span className="eyebrow">{t("MATRYVEX RESPONSE")}</span><p>{assistantAnswer}</p><button type="button" className="secondary-button" onClick={speakAnswer}>Play answer</button></div>}
              {voiceNotice && <p className="voice-notice" role="status">{voiceNotice}</p>}
              <div className="voice-limitations"><strong>{t("Offline voice status")}</strong><p>Typed questions and knowledge answers work offline. Spoken output uses voices installed on your device. Microphone speech recognition is browser-dependent and may use an online service; it is not certified offline in this build. Fully offline voice input requires local speech models for each supported language, which are not bundled yet.</p></div>
            </section>
          )}

          {active === "Material Library" && (
            <section className="workspace-panel"><span className="eyebrow">{t("AGRICULTURAL KNOWLEDGE BASE")}</span><h1>{t("Material Library")}</h1><p className="panel-description">{t("Explore the agricultural residues currently available in the MATRYVEX database.")}</p>
              <div className="library-grid">{materials.map((item, index) => <button className="library-card" key={item} onClick={() => { setMaterial(item); setActive("Waste Scanner"); setResult(null); }}><span className="library-number">0{index + 1}</span><span className="library-icon">🌿</span><h3>{item}</h3><span>{t("Explore material ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢")}</span></button>)}</div>
            </section>
          )}

          {active === "Next-Life Engine" && (
            <section className="workspace-panel"><span className="eyebrow">{t("VALUE CREATION")}</span><h1>{t("Next-Life Engine")}</h1><p className="panel-description">{t("Explore possible applications and alternative uses for agricultural residues.")}</p>
              <div className="engine-panel"><div className="engine-icon">⚙️</div><h2>{t("Give agricultural residues another purpose.")}</h2><p>{t("The MATRYVEX recommendation engine retrieves application pathways from its agricultural material database.")}</p><button className="primary-button" onClick={() => setActive("Waste Scanner")}>{t("Start Exploring ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢")}</button></div>
            </section>
          )}

          {active === "Regional Intelligence" && (
            <section className="workspace-panel"><span className="eyebrow">{t("AGRICULTURAL LANDSCAPE")}</span><h1>{t("Regional Intelligence")}</h1><p className="panel-description">{t("A future regional knowledge layer for exploring crop residues across Indian states and union territories.")}</p>
              <div className="engine-panel"><div className="engine-icon">🗺️</div><h2>{t("Explore agricultural resources by region.")}</h2><p>{t("Regional residue statistics and verified location-based data are planned for a future development phase.")}</p></div>
            </section>
          )}

          {active === "MATRYVEX Connect" && (
            <section className="workspace-panel"><span className="eyebrow">{t("COLLABORATION ECOSYSTEM")}</span><h1>{t("MATRYVEX Connect")}</h1><p className="panel-description">{t("Bringing agricultural resource suppliers and potential users closer together.")}</p>
              <div className="connect-grid">{roles.map((item) => <div className="connect-card" key={item.id}><span className="connect-icon">{item.icon}</span><h3>{t(item.title)}</h3><p>{t(item.description)}</p></div>)}</div>
              <div className="connect-note"><strong>{t("Future development:")}</strong> {t("Supplier listings, buyer requirements, enquiries and direct farmer–industry connections are planned and are not yet live.")}</div>
            </section>
          )}
          <footer>MATRYVEX © 2026 · {t("KNOW THE MATERIAL. DISCOVER ITS NEXT LIFE.")}</footer>
        </div>
      </main>
    </div>
  );
}

export default App;



