interface AboutUsModalProps {
  open: boolean;
  onClose: () => void;
}

const GAPS = [
  {
    title: "Poor Retrieval",
    desc: "Important information may not be retrieved by single-pass search.",
  },
  {
    title: "Keyword Limitations",
    desc: "Semantic search may miss exact technical terms.",
  },
  {
    title: "Multi-Document Complexity",
    desc: "Combining information from multiple PDFs is challenging.",
  },
  {
    title: "Incorrect Ranking",
    desc: "Relevant passages may not appear at the top.",
  },
  {
    title: "Unverified Citations",
    desc: "Citations may not genuinely support generated claims.",
  },
  {
    title: "Hallucinations",
    desc: "AI may generate information that is not available in the uploaded documents.",
  },
];

const MISSION = [
  "Support multiple PDF uploads and text extraction.",
  "Implement dense and BM25-based hybrid retrieval.",
  "Combine results using Reciprocal Rank Fusion (RRF).",
  "Improve relevance through reranking.",
  "Generate evidence-based answers using an LLM.",
  "Verify citations and detect unsupported claims.",
  "Evaluate retrieval accuracy and system performance.",
];

const DIFFERENTIATORS = [
  {
    title: "Hybrid Retrieval",
    desc: "Combines semantic and keyword search to retrieve relevant information.",
  },
  {
    title: "RRF Fusion",
    desc: "Combines rankings from multiple retrieval methods.",
  },
  {
    title: "Smart Reranking",
    desc: "Uses BGE Reranker to prioritize relevant passages.",
  },
  {
    title: "Multi-Document Search",
    desc: "Retrieves information across multiple PDF documents.",
  },
  {
    title: "Citation Verification",
    desc: "Checks whether cited sources support generated claims.",
  },
  {
    title: "Evidence Validation",
    desc: "Identifies conflicting information and insufficient evidence.",
  },
];

const TECH_STACK = [
  { label: "Frontend", value: "React 19 + Vite" },
  { label: "Backend", value: "Python, FastAPI" },
  { label: "Document Processing", value: "PyMuPDF" },
  { label: "Embeddings", value: "Sentence Transformers" },
  { label: "Retrieval", value: "FAISS, BM25" },
  { label: "Ranking", value: "RRF" },
  { label: "LLM", value: "Llama from Ollama" },
  { label: "Database", value: "SQLite, ChromaDB" },
];

const TEAM_MEMBERS = [
  { role: "Member 1", name: "Sneha M Patil" },
  { role: "Member 2", name: "Sheetal R Awalekar" },
  { role: "Member 3", name: "Vijaylaxmi S Kakhandaki" },
  { role: "Member 4", name: "Sunakshi Thakur" },
];

const REFERRED_PAPERS = [
  {
    label: "Paper 1",
    title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (2020)",
    authors: "Patrick Lewis, Ethan Perez, Aleksandra Piktus, et al. • NeurIPS 2020",
    url: "https://arxiv.org/abs/2005.11401",
  },
  {
    label: "Paper 2",
    title:
      "ColBERT – Efficient and Effective Passage Search via Contextualized Late Interaction over BERT (2020)",
    authors: "Omar Khattab, Matei Zaharia • ACM SIGIR 2020",
    url: "https://arxiv.org/abs/2004.12832",
  },
  {
    label: "Paper 3",
    title: "Lost in the Middle: How Language Models Use Long Contexts (2024)",
    authors: "Nelson F. Liu, Kevin Lin, John Hewitt, et al. • TACL 2024",
    url: "https://arxiv.org/abs/2307.03172",
  },
  {
    label: "Paper 4",
    title:
      "Self-RAG – Learning to Retrieve, Generate, and Critique through Self-Reflection (2024)",
    authors: "Akari Asai, Zeqiu Wu, Yizhong Wang, Avirup Sil, Hannaneh Hajishirzi • ICLR 2024",
    url: "https://arxiv.org/abs/2310.11511",
  },
  {
    label: "Paper 5",
    title: "RAGAs – Automated Evaluation of Retrieval-Augmented Generation (2024)",
    authors: "Shahul Es, Jithin James, Luis Espinosa-Anke, Steven Schockaert • EACL 2024",
    url: "https://arxiv.org/abs/2309.15217",
  },
  {
    label: "Paper 6",
    title:
      "ARES – An Automated Evaluation Framework for Retrieval-Augmented Generation Systems (2024)",
    authors: "Jon Saad-Falcon, Omar Khattab, Christopher Potts, Matei Zaharia • NAACL 2024",
    url: "https://arxiv.org/abs/2311.09476",
  },
  {
    label: "Paper 7",
    title: "From local to global: A graph RAG approach to query-focused summarization (2024)",
    authors: "Edge, D., Trinh, H., Cheng, N., et al. • arXiv • Cited by: 4359",
    url: "https://doi.org/10.48550/arxiv.2404.16130",
  },
  {
    label: "Paper 8",
    title: "Retrieval-augmented generation for large language models: A survey (2023)",
    authors: "Gao, Y., Xiong, Y., Gao, X., et al. • arXiv • Cited by: 9901",
    url: "https://doi.org/10.48550/arxiv.2312.10997",
  },
  {
    label: "Paper 9",
    title: "Dense passage retrieval for open-domain question answering (2020)",
    authors: "Karpukhin, V., Oguz, B., Min, S., et al. • EMNLP 2020 • Cited by: 10728",
    url: "https://doi.org/10.18653/v1/2020.emnlp-main.550",
  },
  {
    label: "Paper 10",
    title: "Corrective retrieval augmented generation (2024)",
    authors: "Yan, S.-Q., Gu, J.-C., Zhu, Y., & Ling, Z.-H. • arXiv • Cited by: 1133",
    url: "https://doi.org/10.48550/arxiv.2401.15884",
  },
];

export function AboutUsModal({ open, onClose }: AboutUsModalProps) {
  if (!open) return null;

  return (
    <div className="aboutus-overlay" onClick={onClose}>
      <div className="aboutus-modal" onClick={(e) => e.stopPropagation()}>
        <div className="aboutus-header">
          <div>
            <h2>Ragnify — About Us</h2>
            <p>
              To develop an intelligent multi-document question-answering system that improves
              retrieval accuracy, ranks relevant information effectively, and generates answers
              supported by verified document citations.
            </p>
          </div>
          <button
            type="button"
            className="docs-close"
            onClick={onClose}
            aria-label="Close About Us"
          >
            ✕
          </button>
        </div>

        <div className="aboutus-body">
          <section className="aboutus-section">
            <h3>Gaps in Existing Solutions</h3>
            <div className="aboutus-grid-2">
              {GAPS.map((gap) => (
                <div key={gap.title} className="aboutus-card">
                  <div className="aboutus-card-title">{gap.title}</div>
                  <div className="aboutus-card-desc">{gap.desc}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="aboutus-section">
            <h3>Our Mission</h3>
            <ul className="aboutus-list">
              {MISSION.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="aboutus-section">
            <h3>What Makes It Different</h3>
            <div className="aboutus-grid-3">
              {DIFFERENTIATORS.map((feat) => (
                <div key={feat.title} className="aboutus-card">
                  <div className="aboutus-badge">{feat.title}</div>
                  <div className="aboutus-card-desc">{feat.desc}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="aboutus-section">
            <h3>Built With — Technology Stack</h3>
            <div className="aboutus-grid-2">
              {TECH_STACK.map((item) => (
                <div key={item.label} className="aboutus-stack-row">
                  <span className="aboutus-stack-label">{item.label}</span>
                  <span className="aboutus-stack-val">{item.value}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="aboutus-section">
            <h3>The Team</h3>
            <p className="aboutus-team-sub">
              From <strong>KLS Gogte Institute of Technology</strong> for{" "}
              <strong>Mini Project: Semester 5</strong>
            </p>
            <div className="aboutus-grid-2">
              {TEAM_MEMBERS.map((member) => (
                <div key={member.name} className="aboutus-card">
                  <div className="aboutus-badge">{member.role}</div>
                  <div className="aboutus-card-title">{member.name}</div>
                </div>
              ))}
            </div>

            <div className="aboutus-links">
              <a
                href="https://github.com/sheetalawalekar6262-art/Ragnify"
                target="_blank"
                rel="noopener noreferrer"
                className="aboutus-link-btn"
              >
                GitHub Repository ↗
              </a>
              <span className="aboutus-link-soon">
                Live Demo / Pitch Deck (Coming Soon)
              </span>
            </div>
          </section>

          <section className="aboutus-section">
            <h3>Referred Research Papers</h3>
            <div className="aboutus-papers">
              {REFERRED_PAPERS.map((paper) => (
                <a
                  key={paper.label}
                  href={paper.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="aboutus-paper-card"
                >
                  <div>
                    <div className="aboutus-paper-top">
                      <span className="aboutus-paper-tag">{paper.label}</span>
                      <span className="aboutus-paper-title">{paper.title}</span>
                    </div>
                    <div className="aboutus-paper-authors">{paper.authors}</div>
                  </div>
                  <span className="aboutus-paper-arrow">↗</span>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}