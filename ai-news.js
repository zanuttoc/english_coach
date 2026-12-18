const AiNewsEngine = (() => {
  const CACHE_KEY = "english_coach_ai_news_v3";
  const TRANS_CACHE_KEY = "english_coach_it_trans_v1";

  // High-signal AI Engineering, Inference & LLM Glossary (EN -> IT)
  const AI_GLOSSARY = {
    "inference": { it: "inferenza (esecuzione del modello)", note: "La fase in cui il modello genera token in risposta a un prompt." },
    "throughput": { it: "velocità di elaborazione (token/sec)", note: "Quanti token al secondo un inference engine riesce a servire." },
    "latency": { it: "latenza (TTFT / tempo di risposta)", note: "TTFT = Time To First Token, il ritardo prima della prima parola." },
    "quantization": { it: "quantizzazione (compressione pesi)", note: "Riduce i pesi da FP16 a INT8/INT4/FP4 per far girare modelli locali su meno VRAM." },
    "quantized": { it: "quantizzato (compresso)", note: "Es. 'a 4-bit quantized Qwen model' gira comodamente in locale." },
    "kv cache": { it: "cache Key-Value (memoria contesto)", note: "Salva gli stati di attenzione dei token già letti per non ricalcolarli." },
    "speculative decoding": { it: "decodifica speculativa", note: "Un modello piccolo 'bozza' i token e il modello grande li verifica in parallelo: 2-3x più veloce!" },
    "prefill": { it: "fase di prefill (lettura prompt)", note: "La lettura iniziale dell'intero prompt prima di iniziare a generare token." },
    "memory bandwidth": { it: "larghezza di banda della memoria", note: "Il vero collo di bottiglia della generazione token-per-token sulle GPU." },
    "unified memory": { it: "memoria unificata", note: "Architettura Apple Silicon/APU dove CPU e GPU condividono la stessa RAM veloce." },
    "open-weights": { it: "pesi aperti (modello scaricabile)", note: "Modelli i cui parametri sono scaricabili e eseguibili localmente." },
    "frontier": { it: "di frontiera (stato dell'arte)", note: "'Frontier models' indica i modelli più avanzati al mondo (Claude, Gemini, GPT, DeepSeek)." },
    "flagship": { it: "modello di punta / ammiraglia", note: "Il modello top di gamma di un laboratorio AI." },
    "distillation": { it: "distillazione", note: "Trasferire le capacità di un modello gigante in un modello locale molto più piccolo." },
    "active parameters": { it: "parametri attivi", note: "Nei modelli MoE (Mixture of Experts) solo una frazione dei parametri si attiva per ogni token." },
    "offloading": { it: "scarico parziale (GPU/CPU)", note: "Spostare alcuni layer del modello dalla VRAM alla RAM di sistema." },
    "context window": { it: "finestra di contesto", note: "Il numero massimo di token che un LLM può elaborare in una sola richiesta." },
    "benchmark": { it: "test di riferimento", note: "Suite di test (es. SWE-bench, LiveCodeBench, GPQA) per misurare i modelli." },
    "reasoning": { it: "ragionamento strutturato", note: "Capacità di pensare passo passo prima di emettere la risposta finale." },
    "test-time compute": { it: "calcolo in fase di inferenza", note: "Allocare più tempo di 'pensiero' durante la risposta per migliorare la precisione." },
    "hallucination": { it: "allucinazione", note: "Quando un modello genera informazioni false ma plausibili." },
    "tool calling": { it: "chiamata di strumenti / funzioni", note: "Capacità di un LLM di invocare API, terminale, database o codice." },
    "agentic": { it: "agentico (capace di agire in autonomia)", note: "Aggettivo chiave per descrivere workflow multi-step con agenti AI." },
    "codebase": { it: "base di codice / repository", note: "L'insieme di tutti i file di un progetto software." },
    "regression": { it: "regressione (nuovo bug su codice funzionante)", note: "Quando una modifica rompe una funzionalità che prima andava bene." },
    "trade-off": { it: "compromesso", note: "Es. il trade-off tra qualità del modello e velocità in token/sec." },
    "bottleneck": { it: "collo di bottiglia", note: "Il fattore che limita le prestazioni complessive di un engine." },
    "outperform": { it: "superare nelle prestazioni", note: "Verbo standard nei paper e benchmark AI." },
    "fine-tuning": { it: "addestramento mirato / rifinitura", note: "Specializzare un modello base su un dataset specifico (es. LoRA/QLoRA)." },
    "deployment": { it: "rilascio / messa in produzione", note: "Servire un modello in produzione tramite engine come vLLM o SGLang." },
    "batching": { it: "raggruppamento richieste (continuous batching)", note: "Tecnica chiave degli inference engine per servire molti utenti insieme." },
    "vram": { it: "memoria video GPU (VRAM)", note: "La risorsa più preziosa quando fai girare modelli locali." },
    "gguf": { it: "formato GGUF (llama.cpp)", note: "Formato file standard per eseguire LLM quantizzati in locale su CPU/GPU." },
    "moe": { it: "Mixture of Experts (miscela di esperti)", note: "Architettura sparsa: altissima intelligenza con pochi parametri attivi per token." },
    "multimodal": { it: "multimodale", note: "Capace di ragionare su testo, immagini, audio e video nativamente." },
    "latency-sensitive": { it: "sensibile alla latenza", note: "Applicazioni (come voce o autocomplete) dove ogni millisecondo conta." },
    "context drift": { it: "deriva del contesto", note: "Quando in una chat molto lunga il modello perde il filo delle istruzioni iniziali." },
    "needle in a haystack": { it: "ago nel pagliaio", note: "Test celebre per verificare se un LLM ritrova un singolo dettaglio in 1M+ token." },
    "prompt processing": { it: "elaborazione del prompt", note: "Velocità (token/s) con cui l'engine digerisce il testo in ingresso." },
    "zero-dependency": { it: "senza dipendenze esterne", note: "Software pulito in C/C++ (come llama.cpp) che compila ed esegue ovunque." }
  };

  // Strict relevance keywords for live fetching
  const FOCUS_KEYWORDS = [
    "vllm", "llama.cpp", "sglang", "tensorrt", "ollama", "mlx", "gguf", "exl2", "awq", "fp8", "fp4",
    "inference", "kv cache", "speculative decoding", "flashattention", "quantization", "moe",
    "qwen", "deepseek", "llama", "gemma", "mistral", "phi-", "claude", "gemini", "gpt-", "o3", "o4",
    "openai", "anthropic", "open-weights", "open weights", "local llm", "frontier model", "reasoning model",
    "swe-bench", "benchmark", "token", "context window", "lora", "distillation", "cuda", "gpu"
  ];

  // Curated High-Signal Bank: 100% focused on Inference Engines, Local Models, Frontier Releases
  const CURATED_BANK = [
    {
      id: "inf_vllm_sglang_speed",
      category: "Inference Engines",
      level: "B2",
      emoji: "⚡",
      source: "Inference Weekly",
      read_minutes: 3,
      title_en: "Speculative Decoding & Paged KV Cache Push vLLM and SGLang to Record Throughput",
      title_it: "Speculative Decoding e Paged KV Cache Spingono vLLM e SGLang a Throughput Record",
      summary_en: "Modern serving engines are slashing time-to-first-token and doubling generation speed by combining prefix caching, FP8 kernels, and draft-model verification.",
      summary_it: "I moderni inference engine abbattono il time-to-first-token e raddoppiano la velocità combinando prefix caching, kernel FP8 e verifica con modelli draft.",
      paragraphs: [
        {
          en: "Running large language models in production used to be bottlenecked by memory bandwidth and fragmented GPU memory. Engines like vLLM and SGLang have flipped the economics of serving by introducing paged KV cache management and RadixAttention for automatic prefix reuse.",
          it: "Far girare grandi modelli linguistici in produzione era un tempo bloccato dalla larghezza di banda della memoria e dalla VRAM frammentata. Engine come vLLM e SGLang hanno rivoluzionato i costi introducendo la gestione a pagine della KV cache e RadixAttention per riutilizzare automaticamente i prefissi."
        },
        {
          en: "The biggest recent speedup comes from speculative decoding. Instead of generating one token per forward pass of a massive model, a tiny draft model proposes several tokens ahead, and the main model verifies them all in a single parallel pass—delivering lossless output up to 2.5x faster.",
          it: "L'accelerazione recente più grande arriva dallo speculative decoding. Invece di generare un solo token per ogni passaggio di un modello enorme, un minuscolo modello draft propone più token in anticipo e il modello principale li verifica tutti in un unico passaggio parallelo, offrendo output identico fino a 2,5 volte più veloce."
        },
        {
          en: "Combined with native FP8 quantization and disaggregated prefill-decode clusters, teams can now serve latency-sensitive coding assistants and real-time voice agents at a fraction of last year's GPU budget.",
          it: "Combinando quantizzazione FP8 nativa e cluster separati per prefill e decode, i team possono oggi servire assistenti di coding sensibili alla latenza e agenti vocali in tempo reale a una frazione del budget GPU dell'anno scorso."
        }
      ],
      vocab: [
        { id: "nw_inf_1", term: "throughput", translation_it: "capacità di elaborazione (token/s)", example_en: "SGLang boosted our serving throughput by 40 percent.", note_it: "Da non confondere con latency: throughput = volume totale al secondo." },
        { id: "nw_inf_2", term: "speculative decoding", translation_it: "decodifica speculativa", example_en: "Speculative decoding accelerates generation without changing output quality.", note_it: "Tecnica chiave in vLLM, SGLang e llama.cpp." },
        { id: "nw_inf_3", term: "memory bandwidth", translation_it: "larghezza di banda della memoria", example_en: "Token generation is heavily bound by GPU memory bandwidth.", note_it: "Ecco perché la velocità della VRAM conta più dei soli TFLOPS in decode!" },
        { id: "nw_inf_4", term: "prefill", translation_it: "elaborazione iniziale del prompt", example_en: "Long documents make the prefill phase compute-intensive.", note_it: "Contrapposto a 'decode' (generazione token uno alla volta)." },
        { id: "nw_inf_5", term: "lossless", translation_it: "senza perdita di qualità", example_en: "Speculative decoding guarantees mathematically lossless output.", note_it: "Letteralmente 'senza perdite'." }
      ],
      quiz: [
        {
          type: "comprehension",
          question_en: "How does speculative decoding speed up LLM generation without losing quality?",
          question_it: "Come fa lo speculative decoding ad accelerare la generazione LLM senza perdere qualità?",
          options_en: [
            "A tiny draft model proposes multiple tokens that the main model verifies in one parallel pass",
            "It skips every second word in the sentence",
            "It disables the KV cache during inference",
            "It converts the prompt into a lower resolution image"
          ],
          options_it: [
            "Un piccolo modello draft propone più token che il modello principale verifica in un solo passaggio parallelo",
            "Salta una parola ogni due nella frase",
            "Disattiva la KV cache durante l'inferenza",
            "Converte il prompt in un'immagine a bassa risoluzione"
          ],
          answer_index: 0,
          explanation_en: "Verifying multiple draft tokens in parallel uses GPU compute efficiently while guaranteeing identical output.",
          explanation_it: "Verificare più token draft in parallelo sfrutta bene la GPU garantendo lo stesso identico output."
        },
        {
          type: "cloze",
          question_en: "Complete the sentence: \"Running LLMs in production used to be bottlenecked by _____.\"",
          question_it: "Completa la frase: \"Far girare LLM in produzione era bloccato dalla _____.\"",
          options_en: ["memory bandwidth", "screen brightness", "keyboard layout", "audio volume"],
          options_it: ["larghezza di banda della memoria", "luminosità schermo", "layout tastiera", "volume audio"],
          answer_index: 0,
          explanation_en: "During decode, loading model weights from VRAM on every token makes memory bandwidth the primary limit.",
          explanation_it: "In fase di decode, leggere i pesi dalla VRAM per ogni token rende la memory bandwidth il limite principale."
        },
        {
          type: "vocab",
          question_en: "What does 'lossless' mean in inference optimization?",
          question_it: "Cosa significa 'lossless' nell'ottimizzazione dell'inferenza?",
          options_en: [
            "Zero degradation in output accuracy or quality",
            "Running without an internet connection",
            "Using less electricity than a lightbulb",
            "Deleting old conversation history"
          ],
          options_it: [
            "Nessun degrado nella precisione o qualità dell'output",
            "Eseguire senza connessione internet",
            "Usare meno elettricità di una lampadina",
            "Cancellare la cronologia chat"
          ],
          answer_index: 0,
          explanation_en: "'Lossless' means the optimization preserves exact mathematical quality.",
          explanation_it: "'Lossless' indica che l'ottimizzazione preserva esattamente la qualità originale."
        }
      ]
    },
    {
      id: "loc_sparse_moe",
      category: "Modelli Locali",
      level: "B1+",
      emoji: "🏠",
      source: "LocalLLaMA Pulse",
      read_minutes: 3,
      title_en: "Sparse MoE Open-Weights Models Bring Frontier-Grade Coding to Consumer GPUs",
      title_it: "I Modelli Open-Weights MoE Portano il Coding di Frontiera sulle GPU Consumer",
      summary_en: "By activating only 3B to 8B parameters per token out of 30B+ total weights, new local Mixture-of-Experts models run blazingly fast at home.",
      summary_it: "Attivando solo 3-8 miliardi di parametri per token su oltre 30B totali, i nuovi modelli locali Mixture-of-Experts girano velocissimi a casa.",
      paragraphs: [
        {
          en: "The local AI community has fallen in love with Mixture-of-Experts (MoE) architectures. Models like the latest Qwen and DeepSeek open-weights releases pack huge knowledge into 30B+ total parameters, yet activate only a tiny fraction of active parameters for each generated token.",
          it: "La community dell'AI locale si è innamorata delle architetture Mixture-of-Experts (MoE). Modelli come gli ultimi rilasci open-weights di Qwen e DeepSeek racchiudono un'enorme conoscenza in oltre 30B di parametri totali, ma attivano solo una piccola frazione di parametri attivi per ogni token generato."
        },
        {
          en: "In practice, this changes the trade-off on consumer hardware. A 4-bit quantized MoE model can fit comfortably inside 24GB of VRAM—or run smoothly on Apple Silicon unified memory—while streaming answers at 60 to 100 tokens per second.",
          it: "In pratica, questo cambia il compromesso sull'hardware consumer. Un modello MoE quantizzato a 4-bit entra comodamente in 24GB di VRAM—o gira fluido su memoria unificata Apple Silicon—generando risposte a 60-100 token al secondo."
        },
        {
          en: "Even better, smart CPU/GPU offloading in llama.cpp lets enthusiasts keep the router and attention layers on the GPU while spilling cold expert weights to system RAM, unlocking surprisingly capable coding assistants with zero API bills.",
          it: "Ancora meglio, l'offloading intelligente CPU/GPU in llama.cpp permette agli appassionati di tenere router e layer di attenzione su GPU spostando gli esperti meno usati in RAM di sistema, sbloccando assistenti di coding sorprendenti senza costi API."
        }
      ],
      vocab: [
        { id: "nw_moe_1", term: "active parameters", translation_it: "parametri attivi", example_en: "This 35B MoE model uses only 3B active parameters per token.", note_it: "Meno parametri attivi = inferenza molto più veloce!" },
        { id: "nw_moe_2", term: "quantized", translation_it: "quantizzato / compresso", example_en: "A Q4_K_M quantized checkpoint fits on a single RTX 4090.", note_it: "Standard assoluto nel mondo LocalLLaMA." },
        { id: "nw_moe_3", term: "trade-off", translation_it: "compromesso", example_en: "MoE architectures improve the speed-versus-intelligence trade-off.", note_it: "Parola usatissima in ingegneria." },
        { id: "nw_moe_4", term: "offloading", translation_it: "scarico parziale su CPU/RAM", example_en: "Layer offloading lets you run bigger models than your VRAM allows.", note_it: "Tipico flag `-ngl` di llama.cpp." },
        { id: "nw_moe_5", term: "unified memory", translation_it: "memoria unificata", example_en: "Unified memory makes running 30B local models effortless on laptops.", note_it: "Il punto di forza dei Mac M-series e delle nuove APU." }
      ],
      quiz: [
        {
          type: "comprehension",
          question_en: "Why are sparse MoE models so fast on local consumer hardware?",
          question_it: "Perché i modelli MoE sparsi sono così veloci sull'hardware consumer locale?",
          options_en: [
            "Only a small fraction of their total parameters are activated for each token",
            "They ignore punctuation and short words",
            "They stream answers from a hidden cloud server",
            "They only work with 100-token prompts"
          ],
          options_it: [
            "Solo una piccola frazione dei parametri totali viene attivata per ogni token",
            "Ignorano la punteggiatura e le parole corte",
            "Ricevono risposte da un server cloud nascosto",
            "Funzionano solo con prompt da 100 token"
          ],
          answer_index: 0,
          explanation_en: "Sparse routing activates only a few experts per token, keeping compute and bandwidth low.",
          explanation_it: "Il routing sparso attiva solo pochi esperti per token, mantenendo bassi calcolo e banda."
        },
        {
          type: "cloze",
          question_en: "Fill in the blank: \"Smart CPU/GPU _____ lets enthusiasts keep attention layers on the GPU.\"",
          question_it: "Completa la frase: \"L'_____ intelligente CPU/GPU permette di tenere i layer di attenzione sulla GPU.\"",
          options_en: ["offloading", "uploading", "recharging", "bookmarking"],
          options_it: ["offloading (scarico parziale)", "caricamento", "ricarica", "salvataggio segnalibri"],
          answer_index: 0,
          explanation_en: "Offloading splits model layers between GPU VRAM and system RAM.",
          explanation_it: "L'offloading divide i layer del modello tra la VRAM della GPU e la RAM di sistema."
        },
        {
          type: "vocab",
          question_en: "What does 'trade-off' mean?",
          question_it: "Cosa significa 'trade-off'?",
          options_en: [
            "A balance between two competing qualities, like speed vs accuracy",
            "Turning off a computer completely",
            "Selling a graphics card online",
            "A software license agreement"
          ],
          options_it: [
            "Un compromesso tra due qualità in competizione, come velocità vs precisione",
            "Spegnere del tutto un computer",
            "Vendere una scheda video online",
            "Un contratto di licenza software"
          ],
          answer_index: 0,
          explanation_en: "In AI engineering, quantization is always a trade-off between VRAM size and precision.",
          explanation_it: "Nell'ingegneria AI, la quantizzazione è sempre un trade-off tra VRAM occupata e precisione."
        }
      ]
    },
    {
      id: "front_long_context",
      category: "Modelli di Frontiera",
      level: "B2",
      emoji: "🚀",
      source: "Frontier AI Radar",
      read_minutes: 3,
      title_en: "New Frontier Releases Push Multi-Step Reasoning and 1M+ Context Windows to New Heights",
      title_it: "I Nuovi Modelli di Frontiera Spingono Ragionamento Multi-Step e Contesto 1M+ a Nuovi Livelli",
      summary_en: "Flagship frontier models now combine adaptive test-time compute, near-perfect long-context recall, and autonomous multi-repo coding.",
      summary_it: "I modelli di punta combinano ora test-time compute adattivo, richiamo quasi perfetto su contesti lunghissimi e coding autonomo su più repository.",
      paragraphs: [
        {
          en: "The latest wave of frontier model releases is shifting the spotlight from raw pre-training scale to adaptive reasoning. Rather than spending the same compute on every query, flagship systems now dynamically scale their internal chain of thought based on problem difficulty.",
          it: "L'ultima ondata di rilasci di modelli di frontiera sta spostando i riflettori dalla sola scala di pre-training al ragionamento adattivo. Invece di spendere lo stesso calcolo su ogni domanda, i sistemi di punta scalano dinamicamente la propria catena di pensiero in base alla difficoltà."
        },
        {
          en: "Long-context reliability has also made a massive leap. On demanding needle-in-a-haystack and multi-file refactoring benchmarks, new frontier models maintain sharp recall across over a million tokens without suffering from severe context drift.",
          it: "Anche l'affidabilità sui contesti lunghi ha fatto un salto enorme. Nei test needle-in-a-haystack e nei benchmark di refactoring multi-file, i nuovi modelli di frontiera mantengono un richiamo preciso oltre il milione di token senza soffrire di grave deriva del contesto."
        },
        {
          en: "For engineers, the real magic is agentic tool calling: models can inspect logs, query documentation, write patches, and catch regressions autonomously—turning the developer's role into high-level architect and reviewer.",
          it: "Per gli ingegneri, la vera magia è il tool calling agentico: i modelli ispezionano log, consultano documentazione, scrivono patch e intercettano regressioni in autonomia, trasformando il ruolo dello sviluppatore in architetto e revisore."
        }
      ],
      vocab: [
        { id: "nw_fr_1", term: "flagship", translation_it: "modello di punta / ammiraglia", example_en: "Each AI lab released a new flagship reasoning model this quarter.", note_it: "Letteralmente 'nave ammiraglia'." },
        { id: "nw_fr_2", term: "context drift", translation_it: "deriva del contesto", example_en: "Better attention mechanisms reduce context drift in long sessions.", note_it: "Quando il modello dimentica vincoli dati 50 messaggi prima." },
        { id: "nw_fr_3", term: "tool calling", translation_it: "chiamata di strumenti / API", example_en: "Reliable tool calling is the backbone of every AI coding agent.", note_it: "Fondamentale per collegare gli LLM al mondo reale." },
        { id: "nw_fr_4", term: "regression", translation_it: "regressione (bug su codice già sano)", example_en: "Automated tests help the agent spot any regression immediately.", note_it: "Termine quotidiano nello sviluppo software." },
        { id: "nw_fr_5", term: "needle in a haystack", translation_it: "ago nel pagliaio", example_en: "The model scored 99% on the 1M-token needle-in-a-haystack test.", note_it: "Benchmark famosissimo per il long-context." }
      ],
      quiz: [
        {
          type: "comprehension",
          question_en: "How do new flagship frontier models handle easy vs hard queries?",
          question_it: "Come gestiscono i nuovi modelli di frontiera le domande facili rispetto a quelle difficili?",
          options_en: [
            "They dynamically scale their reasoning compute depending on problem difficulty",
            "They always spend exactly five minutes thinking",
            "They refuse to answer short questions",
            "They disable tool calling on hard tasks"
          ],
          options_it: [
            "Scalano dinamicamente il calcolo di ragionamento in base alla difficoltà del problema",
            "Impiegano sempre esattamente cinque minuti a pensare",
            "Rifiutano di rispondere a domande brevi",
            "Disattivano il tool calling sui compiti difficili"
          ],
          answer_index: 0,
          explanation_en: "Adaptive test-time compute saves latency on simple prompts and thinks deeper on hard ones.",
          explanation_it: "Il test-time compute adattivo risparmia latenza sui prompt semplici e ragiona più a fondo su quelli difficili."
        },
        {
          type: "cloze",
          question_en: "Complete the sentence: \"Models can inspect logs, write patches, and catch _____ autonomously.\"",
          question_it: "Completa la frase: \"I modelli possono ispezionare log, scrivere patch e intercettare _____ in autonomia.\"",
          options_en: ["regressions", "umbrellas", "reservations", "vacations"],
          options_it: ["regressioni (bug)", "ombrelli", "prenotazioni", "vacanze"],
          answer_index: 0,
          explanation_en: "A 'regression' is a bug that breaks previously working behavior.",
          explanation_it: "Una 'regression' è un bug che rompe un comportamento prima funzionante."
        },
        {
          type: "vocab",
          question_en: "What is 'context drift' in long AI conversations?",
          question_it: "Cos'è il 'context drift' nelle lunghe conversazioni AI?",
          options_en: [
            "Gradually losing track of earlier instructions as the prompt grows huge",
            "Running a model on two GPUs at once",
            "Translating text into Italian",
            "Downloading weights too slowly"
          ],
          options_it: [
            "Perdere gradualmente il filo delle istruzioni iniziali man mano che il prompt si allunga",
            "Far girare un modello su due GPU insieme",
            "Tradurre testo in italiano",
            "Scaricare i pesi troppo lentamente"
          ],
          answer_index: 0,
          explanation_en: "Long-context frontier models are specifically trained to resist context drift.",
          explanation_it: "I modelli di frontiera long-context sono addestrati proprio per resistere al context drift."
        }
      ]
    },
    {
      id: "inf_llamacpp_mlx",
      category: "Inference Engines",
      level: "B1+",
      emoji: "🛠️",
      source: "Edge Inference Lab",
      read_minutes: 3,
      title_en: "How llama.cpp and Apple MLX Turned Everyday Laptops Into Serious Local AI Workstations",
      title_it: "Come llama.cpp e Apple MLX Hanno Trasformato i Portatili in Vere Workstation AI Locali",
      summary_en: "Zero-dependency C++ kernels, GGUF quantization, and native Metal/Vulkan backends have made local inference effortless across every OS.",
      summary_it: "Kernel C++ senza dipendenze, quantizzazione GGUF e backend nativi Metal/Vulkan hanno reso l'inferenza locale semplicissima su ogni sistema.",
      paragraphs: [
        {
          en: "Not long ago, running an open-weights LLM required complex Python environments, mismatched CUDA libraries, and hours of troubleshooting. Today, llama.cpp and Apple's MLX framework have stripped away that friction completely.",
          it: "Non molto tempo fa, eseguire un LLM open-weights richiedeva ambienti Python complessi, librerie CUDA incompatibili e ore di debug. Oggi llama.cpp e il framework MLX di Apple hanno eliminato completamente quell'attrito."
        },
        {
          en: "Built as a clean, zero-dependency C++ engine, llama.cpp supports CUDA, Vulkan, Metal, and CPU SIMD instructions out of the box. Its GGUF file format bundles model weights, tokenizer, and metadata into a single portable file you can launch in seconds.",
          it: "Costruito come un engine C++ pulito e senza dipendenze, llama.cpp supporta CUDA, Vulkan, Metal e istruzioni CPU SIMD fin da subito. Il formato GGUF racchiude pesi, tokenizer e metadati in un unico file portatile avviabile in pochi secondi."
        },
        {
          en: "Recent updates have dramatically boosted prompt processing speed and KV cache quantization, letting developers run local coding copilots and private RAG pipelines completely offline on a standard laptop.",
          it: "Gli aggiornamenti recenti hanno accelerato drasticamente l'elaborazione del prompt e la quantizzazione della KV cache, permettendo agli sviluppatori di usare copiloti di coding locali e pipeline RAG private del tutto offline su un normale portatile."
        }
      ],
      vocab: [
        { id: "nw_lc_1", term: "zero-dependency", translation_it: "senza dipendenze esterne", example_en: "Developers love llama.cpp for its zero-dependency C++ design.", note_it: "Significa nessun inferno di librerie da installare." },
        { id: "nw_lc_2", term: "out of the box", translation_it: "pronto all'uso fin da subito", example_en: "Vulkan acceleration works out of the box on most GPUs.", note_it: "Idioma tech popolarissimo!" },
        { id: "nw_lc_3", term: "prompt processing", translation_it: "elaborazione del prompt", example_en: "Fast prompt processing makes long RAG documents feel instant.", note_it: "Nei benchmark di llama.cpp è indicato come `pp512`." },
        { id: "nw_lc_4", term: "troubleshooting", translation_it: "risoluzione dei problemi tecnici", example_en: "Single-file GGUF models save hours of CUDA troubleshooting.", note_it: "Indispensabile nel lavoro IT." },
        { id: "nw_lc_5", term: "friction", translation_it: "attrito / difficoltà d'uso", example_en: "Tools like Ollama removed the friction from local AI.", note_it: "Usatissimo nel design di prodotto e software." }
      ],
      quiz: [
        {
          type: "comprehension",
          question_en: "What makes the GGUF file format so convenient for local LLM users?",
          question_it: "Cosa rende il formato GGUF così comodo per chi usa LLM in locale?",
          options_en: [
            "It bundles weights, tokenizer, and metadata into one portable file",
            "It automatically uploads your files to the cloud",
            "It only runs inside a web browser",
            "It doubles the size of the model"
          ],
          options_it: [
            "Racchiude pesi, tokenizer e metadati in un unico file portatile",
            "Carica automaticamente i tuoi file sul cloud",
            "Gira solo dentro un browser web",
            "Raddoppia le dimensioni del modello"
          ],
          answer_index: 0,
          explanation_en: "GGUF keeps everything self-contained in a single file ready to run.",
          explanation_it: "GGUF mantiene tutto autocontenuto in un solo file pronto all'esecuzione."
        },
        {
          type: "cloze",
          question_en: "Fill in the blank: \"llama.cpp supports CUDA, Vulkan, and Metal _____.\"",
          question_it: "Completa la frase: \"llama.cpp supporta CUDA, Vulkan e Metal _____.\"",
          options_en: ["out of the box", "under the weather", "behind the scenes", "once in a blue moon"],
          options_it: ["pronto all'uso fin da subito", "un po' malato", "dietro le quinte", "una volta ogni morte di papa"],
          answer_index: 0,
          explanation_en: "'Out of the box' means working immediately with no extra setup.",
          explanation_it: "'Out of the box' significa funzionante subito senza configurazioni extra."
        },
        {
          type: "vocab",
          question_en: "What does 'troubleshooting' mean?",
          question_it: "Cosa significa 'troubleshooting'?",
          options_en: [
            "Diagnosing and fixing technical problems",
            "Taking photos of a computer",
            "Buying new hardware online",
            "Writing marketing emails"
          ],
          options_it: [
            "Diagnosticare e risolvere problemi tecnici",
            "Fare foto a un computer",
            "Comprare nuovo hardware online",
            "Scrivere email di marketing"
          ],
          answer_index: 0,
          explanation_en: "Every developer spends time troubleshooting setup or runtime bugs.",
          explanation_it: "Ogni sviluppatore passa tempo a fare troubleshooting su setup o bug."
        }
      ]
    },
    {
      id: "loc_distilled_reasoning",
      category: "Modelli Locali",
      level: "B1+",
      emoji: "🧪",
      source: "Open Weights Digest",
      read_minutes: 3,
      title_en: "Distilled 14B–32B Local Reasoning Models Now Outperform Last Year's Cloud Giants",
      title_it: "I Modelli Locali Distillati 14B–32B Superano i Giganti Cloud dell'Anno Scorso",
      summary_en: "By training compact local models on high-quality reasoning traces from frontier teachers, small models achieve stunning math and code scores.",
      summary_it: "Addestrando modelli locali compatti su tracce di ragionamento di alta qualità da modelli insegnanti di frontiera, i piccoli modelli ottengono risultati sorprendenti in matematica e codice.",
      paragraphs: [
        {
          en: "One of the most exciting surprises in open-weights AI is how well reasoning distillation works. Instead of training a 14B or 32B model only on raw web text, labs generate millions of verified step-by-step reasoning traces from a frontier teacher model.",
          it: "Una delle sorprese più entusiasmanti nell'AI open-weights è quanto funzioni bene la distillazione del ragionamento. Invece di addestrare un modello 14B o 32B solo su testo grezzo del web, i laboratori generano milioni di tracce di ragionamento verificate da un modello insegnante di frontiera."
        },
        {
          en: "When fine-tuned on these curated traces, compact local models learn how to verify equations, spot edge cases in code, and backtrack when an argument fails. On coding and logic benchmarks, today's 32B local checkpoints routinely outperform massive proprietary models from just twelve months ago.",
          it: "Quando vengono rifiniti su queste tracce curate, i modelli locali compatti imparano a verificare equazioni, individuare casi limite nel codice e tornare indietro se un ragionamento fallisce. Nei benchmark di coding e logica, i checkpoint locali 32B di oggi superano regolarmente enormi modelli proprietari di appena dodici mesi fa."
        },
        {
          en: "For privacy-conscious engineers and indie builders, this means you can keep sensitive company codebases completely offline while still enjoying sharp, structured problem solving.",
          it: "Per ingegneri attenti alla privacy e sviluppatori indipendenti, questo significa poter tenere completamente offline codebase aziendali sensibili godendo comunque di una risoluzione problemi lucida e strutturata."
        }
      ],
      vocab: [
        { id: "nw_ds_1", term: "distillation", translation_it: "distillazione", example_en: "Reasoning distillation transfers frontier skills into smaller local models.", note_it: "Un modello grande ('teacher') insegna a uno piccolo ('student')." },
        { id: "nw_ds_2", term: "checkpoint", translation_it: "checkpoint (versione salvata dei pesi)", example_en: "The team uploaded the new 32B checkpoint to Hugging Face.", note_it: "Termine standard per indicare i pesi rilasciati di un modello." },
        { id: "nw_ds_3", term: "edge case", translation_it: "caso limite", example_en: "Good reasoning models catch tricky edge cases before writing code.", note_it: "Situazione rara o estrema che spesso causa bug." },
        { id: "nw_ds_4", term: "outperform", translation_it: "superare nelle prestazioni", example_en: "Compact distilled models outperform much older cloud giants.", note_it: "Verbo frequentissimo nei confronti tra modelli." },
        { id: "nw_ds_5", term: "proprietary", translation_it: "proprietario / chiuso", example_en: "Open-weights models are catching up with proprietary APIs.", note_it: "Opposto di open-source / open-weights." }
      ],
      quiz: [
        {
          type: "comprehension",
          question_en: "How does reasoning distillation make 14B–32B local models so strong?",
          question_it: "Come fa la distillazione del ragionamento a rendere così forti i modelli locali 14B–32B?",
          options_en: [
            "They are fine-tuned on verified step-by-step reasoning traces from a larger frontier teacher",
            "They download answers live from Wikipedia",
            "They require 500GB of VRAM to start",
            "They only memorize short poems"
          ],
          options_it: [
            "Vengono rifiniti su tracce di ragionamento passo-passo verificate da un modello insegnante più grande",
            "Scaricano risposte live da Wikipedia",
            "Richiedono 500GB di VRAM per avviarsi",
            "Memorizzano solo brevi poesie"
          ],
          answer_index: 0,
          explanation_en: "High-quality reasoning traces teach compact models how to verify logic and backtrack.",
          explanation_it: "Tracce di ragionamento di alta qualità insegnano ai modelli compatti a verificare la logica."
        },
        {
          type: "cloze",
          question_en: "Complete: \"Compact local models learn to spot tricky _____ in code.\"",
          question_it: "Completa: \"I modelli locali compatti imparano a individuare _____ nel codice.\"",
          options_en: ["edge cases", "suitcases", "bookcases", "briefcases"],
          options_it: ["casi limite (edge cases)", "valigie", "librerie", "valigette"],
          answer_index: 0,
          explanation_en: "'Edge cases' are unusual inputs or boundary conditions in software.",
          explanation_it: "Gli 'edge cases' sono input insoliti o condizioni limite nel software."
        },
        {
          type: "vocab",
          question_en: "What is a 'checkpoint' in open-weights AI?",
          question_it: "Cos'è un 'checkpoint' nell'AI open-weights?",
          options_en: [
            "A saved snapshot of a neural network's trained weights",
            "A border crossing at an airport",
            "A monthly subscription invoice",
            "A dark mode color theme"
          ],
          options_it: [
            "Uno snapshot salvato dei pesi addestrati di una rete neurale",
            "Un controllo di frontiera in aeroporto",
            "Una fattura di abbonamento mensile",
            "Un tema grafico scuro"
          ],
          answer_index: 0,
          explanation_en: "Labs release model checkpoints on hubs like Hugging Face.",
          explanation_it: "I laboratori pubblicano i checkpoint dei modelli su hub come Hugging Face."
        }
      ]
    },
    {
      id: "front_multimodal_agents",
      category: "Modelli di Frontiera",
      level: "B2",
      emoji: "🧠",
      source: "AI Frontier Dispatch",
      read_minutes: 3,
      title_en: "Frontier Multimodal Models Unify Vision, Code Execution, and Native Audio in One Backbone",
      title_it: "I Modelli Multimodali di Frontiera Unificano Visione, Esecuzione Codice e Audio Nativo",
      summary_en: "Next-generation frontier architectures process screenshots, terminal output, and live voice seamlessly without fragile multi-model glue code.",
      summary_it: "Le architetture di frontiera di nuova generazione elaborano screenshot, output di terminale e voce dal vivo senza fragile codice collante tra modelli separati.",
      paragraphs: [
        {
          en: "Until recently, building a multimodal AI assistant meant stitching together separate models for vision, speech recognition, reasoning, and text-to-speech. Each handoff added latency and dropped crucial details.",
          it: "Fino a poco tempo fa, costruire un assistente AI multimodale significava cucire insieme modelli separati per visione, riconoscimento vocale, ragionamento e sintesi vocale. Ogni passaggio aggiungeva latenza e perdeva dettagli cruciali."
        },
        {
          en: "New unified frontier releases train a single backbone natively across text, images, video frames, and audio tokens. You can share your IDE screen, ask out loud why a shader looks broken, and watch the model inspect the pixels and patch the code in real time.",
          it: "I nuovi rilasci di frontiera unificati addestrano una singola architettura nativamente su testo, immagini, fotogrammi video e token audio. Puoi condividere lo schermo dell'IDE, chiedere a voce perché uno shader non funziona e vedere il modello ispezionare i pixel e correggere il codice in tempo reale."
        },
        {
          en: "Meanwhile, open-weights teams are rapidly porting these unified designs into smaller local models—ensuring that what starts as a frontier exclusive today often arrives on consumer GPUs just months later.",
          it: "Nel frattempo, i team open-weights stanno portando rapidamente questi design unificati in modelli locali più piccoli, garantendo che ciò che nasce oggi come esclusiva di frontiera arrivi spesso sulle GPU consumer pochi mesi dopo."
        }
      ],
      vocab: [
        { id: "nw_fm_1", term: "backbone", translation_it: "architettura portante / base", example_en: "A single unified backbone handles both vision and audio tokens.", note_it: "Letteralmente 'spina dorsale'." },
        { id: "nw_fm_2", term: "stitch together", translation_it: "cucire insieme (sistemi separati)", example_en: "We no longer need to stitch together four separate APIs.", note_it: "Phrasal verb espressivo usatissimo in architettura software." },
        { id: "nw_fm_3", term: "handoff", translation_it: "passaggio di consegne / trasferimento", example_en: "Removing the speech-to-text handoff cuts latency in half.", note_it: "Indica il passaggio dati da un componente a un altro." },
        { id: "nw_fm_4", term: "seamlessly", translation_it: "senza cuciture / in modo fluido", example_en: "The model switches seamlessly between voice and code.", note_it: "Avverbio top per descrivere UX fluida." },
        { id: "nw_fm_5", term: "port", translation_it: "adattare / fare il porting", example_en: "Open-source teams quickly port frontier ideas to local engines.", note_it: "Verbo classico del mondo software." }
      ],
      quiz: [
        {
          type: "comprehension",
          question_en: "What problem do unified multimodal frontier models solve?",
          question_it: "Quale problema risolvono i modelli di frontiera multimodali unificati?",
          options_en: [
            "They remove slow handoffs between separate vision, speech, and text models",
            "They eliminate the need for electricity",
            "They make screenshots black and white",
            "They only accept plain text files"
          ],
          options_it: [
            "Eliminano i lenti passaggi tra modelli separati di visione, voce e testo",
            "Eliminano il bisogno di elettricità",
            "Rendono gli screenshot in bianco e nero",
            "Accettano solo file di testo semplice"
          ],
          answer_index: 0,
          explanation_en: "Native multimodal backbones process audio, vision, and text directly in one model.",
          explanation_it: "Le architetture multimodali native elaborano audio, visione e testo direttamente in un unico modello."
        },
        {
          type: "cloze",
          question_en: "Complete: \"Older apps had to _____ separate models for vision and speech.\"",
          question_it: "Completa: \"Le vecchie app dovevano _____ modelli separati per visione e voce.\"",
          options_en: ["stitch together", "throw away", "turn down", "sleep through"],
          options_it: ["cucire insieme", "buttare via", "rifiutare", "dormire durante"],
          answer_index: 0,
          explanation_en: "'Stitch together' means combining separate pieces into one working pipeline.",
          explanation_it: "'Stitch together' significa unire pezzi separati in un'unica pipeline."
        },
        {
          type: "vocab",
          question_en: "What does 'seamlessly' mean?",
          question_it: "Cosa significa 'seamlessly'?",
          options_en: [
            "Smoothly and without noticeable interruptions or gaps",
            "Very slowly and noisily",
            "Only on weekend mornings",
            "With lots of manual configuration"
          ],
          options_it: [
            "In modo fluido e senza interruzioni o attriti percepibili",
            "Molto lentamente e rumorosamente",
            "Solo nei weekend",
            "Con molta configurazione manuale"
          ],
          answer_index: 0,
          explanation_en: "'Seam' = cucitura; 'seamlessly' = senza giunture visibili.",
          explanation_it: "'Seam' = cucitura; 'seamlessly' = in modo perfettamente fluido."
        }
      ]
    }
  ];

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function stripHtml(html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = String(html || "");
    return (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
  }

  function fetchWithTimeout(url, ms = 5500) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), ms);
    return fetch(url, { signal: ctrl.signal }).finally(() => window.clearTimeout(timer));
  }

  function loadTransCache() {
    try {
      return JSON.parse(window.localStorage.getItem(TRANS_CACHE_KEY) || "{}") || {};
    } catch (_e) {
      return {};
    }
  }

  function saveTransCache(cache) {
    try {
      const keys = Object.keys(cache);
      if (keys.length > 260) {
        keys.slice(0, keys.length - 200).forEach((k) => delete cache[k]);
      }
      window.localStorage.setItem(TRANS_CACHE_KEY, JSON.stringify(cache));
    } catch (_e) {
      // ignore
    }
  }

  async function translateEnToIt(text) {
    const clean = String(text || "").trim();
    if (!clean) return "";
    const low = clean.toLowerCase();
    if (AI_GLOSSARY[low]) return AI_GLOSSARY[low].it;

    const cache = loadTransCache();
    if (cache[clean]) return cache[clean];

    try {
      const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(clean.slice(0, 480)) + "&langpair=en|it";
      const res = await fetchWithTimeout(url, 4500);
      if (!res.ok) throw new Error("trans http");
      const data = await res.json();
      const translated = data && data.responseData && data.responseData.translatedText;
      if (translated && typeof translated === "string" && !/MYMEMORY WARNING/i.test(translated)) {
        cache[clean] = translated.trim();
        saveTransCache(cache);
        return cache[clean];
      }
    } catch (_e) {
      // fallback
    }
    return "";
  }

  function scoreFocusRelevance(text) {
    const low = String(text || "").toLowerCase();
    let score = 0;
    for (const kw of FOCUS_KEYWORDS) {
      if (low.includes(kw)) score += 2;
    }
    return score;
  }

  function inferCategory(text) {
    const low = String(text || "").toLowerCase();
    if (/vllm|llama\.cpp|sglang|tensorrt|mlx|kv cache|speculative|quantiz|kernel|inference|gguf|fp8|fp4|flashattention/.test(low)) {
      return { category: "Inference Engines", emoji: "⚡" };
    }
    if (/qwen|deepseek|llama|gemma|mistral|phi|local|open-weights|open weights|ollama|consumer gpu|moe/.test(low)) {
      return { category: "Modelli Locali", emoji: "🏠" };
    }
    return { category: "Modelli di Frontiera", emoji: "🚀" };
  }

  function extractVocabFromText(fullText, newsId) {
    const found = [];
    const seen = new Set();
    const lower = fullText.toLowerCase();
    const sentences = fullText.split(/(?<=[.!?])\s+/).filter((s) => s.length > 24);

    Object.keys(AI_GLOSSARY).forEach((term) => {
      if (found.length >= 5) return;
      const re = new RegExp("\\b" + term.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\b", "i");
      if (re.test(lower) && !seen.has(term)) {
        seen.add(term);
        const ex = sentences.find((s) => re.test(s)) || `This LLM engineering story highlights "${term}".`;
        found.push({
          id: `${newsId}_v${found.length + 1}`,
          term,
          translation_it: AI_GLOSSARY[term].it,
          example_en: ex.slice(0, 150),
          note_it: AI_GLOSSARY[term].note
        });
      }
    });

    const stopWords = new Set([
      "about", "after", "again", "against", "because", "before", "being", "between",
      "could", "every", "first", "found", "great", "however", "including", "instead",
      "large", "might", "never", "other", "people", "should", "since", "still", "their",
      "there", "these", "thing", "think", "those", "through", "today", "under", "using",
      "where", "which", "while", "without", "world", "would", "years", "company", "article",
      "https", "paper", "model", "models", "based", "results", "method", "approach"
    ]);

    if (found.length < 5) {
      const words = (fullText.match(/\b[A-Za-z][a-z]{5,15}\b/g) || []);
      for (const w of words) {
        if (found.length >= 5) break;
        const wl = w.toLowerCase();
        if (stopWords.has(wl) || seen.has(wl)) continue;
        seen.add(wl);
        const ex = sentences.find((s) => s.toLowerCase().includes(wl)) || fullText.slice(0, 140);
        found.push({
          id: `${newsId}_v${found.length + 1}`,
          term: wl,
          translation_it: "",
          example_en: ex.slice(0, 150),
          note_it: "Termine tecnico estratto dalla notizia AI di oggi."
        });
      }
    }

    return found.slice(0, 5);
  }

  function buildQuizForLiveArticle(article) {
    const quiz = [];
    const text = article.paragraphs.map((p) => p.en).join(" ");
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 35 && s.length < 230);
    const vocab = article.vocab || [];

    for (const v of vocab) {
      if (quiz.length >= 2) break;
      const re = new RegExp("\\b" + v.term.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\b", "i");
      const sent = sentences.find((s) => re.test(s));
      if (!sent) continue;
      const blanked = sent.replace(re, "_____");
      const distractors = ["umbrella", "sandwich", "weekend", "bicycle", "concert", "luggage"]
        .filter((d) => d !== v.term.toLowerCase())
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      const indexed = [v.term, ...distractors]
        .map((o, idx) => ({ o, isAns: idx === 0 }))
        .sort(() => Math.random() - 0.5);

      quiz.push({
        type: "cloze",
        question_en: `Fill in the missing term from today's AI release: "${blanked}"`,
        question_it: "",
        options_en: indexed.map((x) => x.o),
        options_it: [],
        answer_index: indexed.findIndex((x) => x.isAns),
        explanation_en: `The original sentence uses "${v.term}"${v.translation_it ? ` (${v.translation_it})` : ""}.`,
        explanation_it: v.translation_it ? `Nella frase originale si usa "${v.term}", cioè "${v.translation_it}".` : ""
      });
    }

    vocab.filter((v) => v.translation_it).slice(0, 2).forEach((v) => {
      const otherTerms = Object.keys(AI_GLOSSARY).filter((k) => k !== v.term.toLowerCase());
      const picks = otherTerms.sort(() => Math.random() - 0.5).slice(0, 3);
      const indexed = [v.translation_it, ...picks.map((p) => AI_GLOSSARY[p].it)]
        .map((m, idx) => ({ m, isAns: idx === 0 }))
        .sort(() => Math.random() - 0.5);

      quiz.push({
        type: "vocab",
        question_en: `In this AI engineering article, what does "${v.term}" mean?`,
        question_it: `In questo articolo AI, cosa significa "${v.term}"?`,
        options_en: indexed.map((x) => x.m),
        options_it: indexed.map((x) => x.m),
        answer_index: indexed.findIndex((x) => x.isAns),
        explanation_en: `Context: "${v.example_en}"`,
        explanation_it: v.note_it || `Contesto: "${v.example_en}"`
      });
    });

    const topicOpts = [
      article.title_en,
      "Traditional Italian pasta recipes from the 19th century",
      "Weather forecasts for small islands in the Pacific Ocean",
      "Historic sailing ships and maritime museums"
    ]
      .map((o, idx) => ({ o, isAns: idx === 0 }))
      .sort(() => Math.random() - 0.5);

    quiz.push({
      type: "comprehension",
      question_en: "Which headline matches the core focus of this AI news story?",
      question_it: "Quale titolo corrisponde al tema centrale di questa notizia AI?",
      options_en: topicOpts.map((x) => x.o),
      options_it: [],
      answer_index: topicOpts.findIndex((x) => x.isAns),
      explanation_en: `This update from ${article.source} covers: "${article.title_en}".`,
      explanation_it: `Questo aggiornamento di ${article.source} tratta di: "${article.title_en}".`
    });

    return quiz.slice(0, 4);
  }

  function normalizeLiveItem(raw, idx) {
    const id = "live_" + todayStr().replace(/-/g, "") + "_" + idx;
    const title = stripHtml(raw.title || "New LLM Engineering Release");
    const desc = stripHtml(raw.description || raw.summary || "");
    const cleanSentences = desc
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 22);

    const p1 = cleanSentences.slice(0, 2).join(" ") || `${title}.`;
    const p2 = cleanSentences.slice(2, 4).join(" ") || "";
    const paragraphs = [{ en: p1, it: "" }];
    if (p2 && p2 !== p1) paragraphs.push({ en: p2, it: "" });

    const fullText = title + ". " + paragraphs.map((p) => p.en).join(" ");
    const vocab = extractVocabFromText(fullText, id);
    const inferred = inferCategory(fullText);

    const article = {
      id,
      isLive: true,
      category: raw.category || inferred.category,
      level: "B2",
      emoji: inferred.emoji,
      source: raw.source || "AI Engineering Feed",
      url: raw.url || "",
      published_at: raw.published_at || todayStr(),
      read_minutes: 3,
      title_en: title,
      title_it: "",
      summary_en: p1.slice(0, 165) + (p1.length > 165 ? "..." : ""),
      summary_it: "",
      paragraphs,
      vocab,
      quiz: []
    };
    article.quiz = buildQuizForLiveArticle(article);
    return article;
  }

  // Source 1: Hacker News Trending AI (last 7 days, ranked by real community upvotes + Qwen/vLLM/llama.cpp boost)
  async function fetchHnTrendingAi() {
    const since7d = Math.floor(Date.now() / 1000) - 7 * 86400;
    const since14d = Math.floor(Date.now() / 1000) - 14 * 86400;
    const aiRe = /\b(anthropic|claude|openai|gpt[-\s]?\d|qwen\d*|deepseek|vllm|llama\.cpp|sglang|mlx|ollama|gemini|mistral|gemma|open[- ]weights|inference engine|frontier model|quantiz)/i;

    const [topRes, qwenRes, infRes] = await Promise.allSettled([
      fetchWithTimeout(`https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i>${since7d},points>60&hitsPerPage=80`, 5500).then((r) => r.json()),
      fetchWithTimeout(`https://hn.algolia.com/api/v1/search_by_date?query=Qwen&tags=story&numericFilters=created_at_i>${since14d},points>20&hitsPerPage=6`, 5000).then((r) => r.json()),
      fetchWithTimeout(`https://hn.algolia.com/api/v1/search_by_date?query=vLLM&tags=story&numericFilters=created_at_i>${since14d},points>20&hitsPerPage=6`, 5000).then((r) => r.json())
    ]);

    const rawHits = [];
    if (topRes.status === "fulfilled" && topRes.value && Array.isArray(topRes.value.hits)) {
      rawHits.push(...topRes.value.hits.filter((h) => aiRe.test(h.title || "")));
    }
    if (qwenRes.status === "fulfilled" && qwenRes.value && Array.isArray(qwenRes.value.hits)) {
      rawHits.push(...qwenRes.value.hits);
    }
    if (infRes.status === "fulfilled" && infRes.value && Array.isArray(infRes.value.hits)) {
      rawHits.push(...infRes.value.hits);
    }

    // Deduplicate & rank by points + relevance
    const seen = new Set();
    const picked = [];
    for (const h of rawHits) {
      if (!h || !h.title || seen.has(h.objectID)) continue;
      // Skip pure lawsuits/politics unless no model releases
      if (/\b(sue|sued|lawsuit|senate|congress)\b/i.test(h.title)) continue;
      seen.add(h.objectID);
      picked.push(h);
    }
    picked.sort((a, b) => Number(b.points || 0) - Number(a.points || 0));

    // Enrich top 5 candidates with real top English HN comments for rich reading text
    const topCandidates = picked.slice(0, 5);
    const enriched = await Promise.all(
      topCandidates.map(async (h) => {
        let extraText = stripHtml(h.story_text || "");
        try {
          const item = await fetchWithTimeout(`https://hn.algolia.com/api/v1/items/${h.objectID}`, 4000).then((r) => r.json());
          const comments = (item && item.children || [])
            .map((c) => stripHtml(c.text || "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim())
            .filter((t) => t.length >= 90 && t.length <= 520 && !/^(&gt;|>)/.test(t))
            .slice(0, 2);
          if (comments.length) {
            extraText = (extraText ? extraText + " " : "") + comments.join(" ");
          }
        } catch (_e) {
          // keep title + story_text
        }
        const pts = Number(h.points || 0);
        const date = (h.created_at || "").slice(0, 10) || todayStr();
        const fallbackBody = `Trending on Hacker News (${pts} points, ${date}): "${h.title}". Engineers and AI researchers are actively testing its real-world performance, inference latency, and capabilities compared to competing frontier and open-weights models.`;
        return {
          title: stripHtml(h.title),
          description: extraText.length > 70 ? extraText : fallbackBody,
          url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
          source: `HN Trending · ▲${pts} pts`,
          published_at: date,
          relevance: scoreFocusRelevance(h.title + " " + extraText) + Math.min(20, Math.round(pts / 100))
        };
      })
    );
    return enriched;
  }

  // Source 2: Hugging Face Blog (official releases on vLLM, open-weights, frontier)
  async function fetchHuggingFaceBlog() {
    const api = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent("https://huggingface.co/blog/feed.xml");
    const res = await fetchWithTimeout(api, 5000);
    if (!res.ok) throw new Error("hf blog fail");
    const data = await res.json();
    if (!data || data.status !== "ok" || !Array.isArray(data.items)) throw new Error("hf empty");
    return data.items
      .map((it) => {
        const desc = stripHtml(it.description || it.content || "");
        return {
          title: stripHtml(it.title || ""),
          description: desc,
          url: it.link || "",
          source: "Hugging Face Blog",
          published_at: (it.pubDate || "").slice(0, 10) || todayStr(),
          relevance: scoreFocusRelevance((it.title || "") + " " + desc) + 4
        };
      })
      .filter((x) => x.title && x.description.length > 70 && x.relevance >= 6);
  }

  // Source 3: Google News AI Releases (Anthropic, OpenAI, Qwen, DeepSeek, vLLM — last 7 days)
  async function fetchGoogleNewsAi() {
    const q = "(Anthropic OR OpenAI OR Qwen OR DeepSeek OR vLLM OR llama.cpp) when:7d";
    const rss = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
    const api = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(rss);
    const res = await fetchWithTimeout(api, 5000);
    if (!res.ok) throw new Error("gnews fail");
    const data = await res.json();
    if (!data || data.status !== "ok" || !Array.isArray(data.items)) throw new Error("gnews empty");
    return data.items
      .filter((it) => it && it.title && !/\b(sue|sued|lawsuit)\b/i.test(it.title))
      .slice(0, 6)
      .map((it) => {
        const title = stripHtml(it.title || "");
        const desc = stripHtml(it.description || "");
        const date = (it.pubDate || "").slice(0, 10) || todayStr();
        return {
          title,
          description: desc.length > 90
            ? desc
            : `${title}. Published ${date}. This release is one of the hottest AI topics this week among developers following frontier labs, local models, and inference performance.`,
          url: it.link || "",
          source: "AI Breaking News",
          published_at: date,
          relevance: scoreFocusRelevance(title + " " + desc) + 3
        };
      });
  }

  async function fetchLiveAiNews() {
    const results = await Promise.allSettled([
      fetchHnTrendingAi(),
      fetchHuggingFaceBlog(),
      fetchGoogleNewsAi()
    ]);

    let pool = [];
    results.forEach((r) => {
      if (r.status === "fulfilled" && Array.isArray(r.value)) {
        pool = pool.concat(r.value);
      }
    });

    if (pool.length < 3) return null;

    pool.sort((a, b) => (b.relevance || 0) - (a.relevance || 0));

    // Pick 3 diverse stories (try to get 1 Frontier, 1 Local/Open-Weights, 1 Inference Engine)
    const seen = new Set();
    const top3 = [];
    const wantedCats = ["Modelli di Frontiera", "Modelli Locali", "Inference Engines"];

    for (const cat of wantedCats) {
      const match = pool.find((it) => {
        const key = it.title.toLowerCase().slice(0, 40);
        if (seen.has(key)) return false;
        return inferCategory(it.title + " " + it.description).category === cat;
      });
      if (match) {
        seen.add(match.title.toLowerCase().slice(0, 40));
        top3.push(normalizeLiveItem(match, top3.length));
      }
    }

    for (const it of pool) {
      if (top3.length >= 3) break;
      const key = it.title.toLowerCase().slice(0, 40);
      if (seen.has(key)) continue;
      seen.add(key);
      top3.push(normalizeLiveItem(it, top3.length));
    }

    if (top3.length < 3) return null;

    await Promise.all(
      top3.map(async (art) => {
        if (!art.title_it) art.title_it = await translateEnToIt(art.title_en);
        for (const v of art.vocab) {
          if (!v.translation_it) {
            const tr = await translateEnToIt(v.term);
            if (tr) v.translation_it = tr.toLowerCase();
          }
        }
      })
    );

    return top3;
  }

  function getCuratedDailyThree(offset = 0) {
    const dayNum = Math.floor(Date.now() / 86400000) + Number(offset || 0);
    const total = CURATED_BANK.length;
    const picks = [];
    for (let i = 0; i < 3; i += 1) {
      const idx = (dayNum + i) % total;
      picks.push(JSON.parse(JSON.stringify(CURATED_BANK[idx])));
    }
    return picks;
  }

  function loadCachedNews() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(CACHE_KEY) || "null");
      if (raw && raw.date === todayStr() && Array.isArray(raw.items) && raw.items.length === 3) {
        return raw;
      }
    } catch (_e) {
      // ignore
    }
    return null;
  }

  function saveCachedNews(payload) {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch (_e) {
      // ignore
    }
  }

  async function getDailyNews(forceRefresh = false, curatedOffset = 0) {
    if (!forceRefresh) {
      const cached = loadCachedNews();
      if (cached) return cached;
    }

    // If user clicks refresh with curatedOffset > 0 and already had live, allow cycling curated or refreshing live
    if (navigator.onLine !== false && curatedOffset % 2 === 0) {
      const liveItems = await fetchLiveAiNews();
      if (liveItems && liveItems.length === 3) {
        const payload = {
          date: todayStr(),
          mode: "live",
          fetched_at: new Date().toISOString().slice(0, 19),
          items: liveItems
        };
        saveCachedNews(payload);
        return payload;
      }
    }

    const fallback = {
      date: todayStr(),
      mode: "curated",
      fetched_at: new Date().toISOString().slice(0, 19),
      items: getCuratedDailyThree(curatedOffset)
    };
    saveCachedNews(fallback);
    return fallback;
  }

  async function ensureArticleItalian(article) {
    if (!article) return article;
    let changed = false;
    if (!article.title_it) {
      article.title_it = await translateEnToIt(article.title_en);
      changed = true;
    }
    for (const p of article.paragraphs || []) {
      if (!p.it) {
        p.it = await translateEnToIt(p.en);
        changed = true;
      }
    }
    for (const v of article.vocab || []) {
      if (!v.translation_it) {
        v.translation_it = await translateEnToIt(v.term);
        changed = true;
      }
    }
    if (changed) {
      const cached = loadCachedNews();
      if (cached) {
        const idx = cached.items.findIndex((x) => x.id === article.id);
        if (idx >= 0) {
          cached.items[idx] = article;
          saveCachedNews(cached);
        }
      }
    }
    return article;
  }

  async function ensureQuizItalian(q) {
    if (!q) return q;
    if (!q.question_it && q.question_en) q.question_it = await translateEnToIt(q.question_en);
    if ((!q.options_it || !q.options_it.length) && Array.isArray(q.options_en)) {
      const translated = [];
      for (const opt of q.options_en) {
        const tr = await translateEnToIt(opt);
        translated.push(tr || opt);
      }
      q.options_it = translated;
    }
    if (!q.explanation_it && q.explanation_en) q.explanation_it = await translateEnToIt(q.explanation_en);
    return q;
  }

  return {
    getDailyNews,
    getCuratedDailyThree,
    ensureArticleItalian,
    ensureQuizItalian,
    translateEnToIt
  };
})();
