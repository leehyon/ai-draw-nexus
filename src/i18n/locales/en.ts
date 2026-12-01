import type { MessageTree } from './zh-CN.ts'

/**
 * The English text of the interface.
 *
 * The type is the Chinese tree, so a key that exists in one language and
 * not in the other is a build error, not a blank label at runtime.
 */
export const en: MessageTree = {
  common: {
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    delete: 'Delete',
    deleting: 'Deleting...',
    create: 'Create',
    creating: 'Creating...',
    import: 'Import',
    importing: 'Importing...',
    export: 'Export',
    reset: 'Reset',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    apply: 'Apply',
    retry: 'Retry',
    close: 'Close',
    confirm: 'Confirm',
    loading: 'Loading...',
    success: 'Success',
    error: 'Error',
    untitled: 'Untitled',
  },

  language: {
    label: 'Language',
    zh: '中文',
    en: 'English',
    switchTo: 'Switch to {lang}',
  },

  nav: {
    home: 'Home',
    projects: 'Projects',
    profile: 'Profile',
    about: 'About',
  },

  home: {
    slogan: 'The next generation of sketch craft',
    placeholder: 'Describe the sketch you want, or upload a screenshot…',
    uploadAttachment: 'Attach a file',
    uploadAttachmentTip: 'Turn a document into a sketch, or recreate one from a screenshot',
    addLink: 'Add a link',
    addLinkTip: 'Add a web link — AI will read its content',
    addLinkTooltip: 'Add a web link; AI turns its content into a sketch',
    urlPlaceholder: 'Enter a URL...',
    creating: 'Creating...',
    send: 'Send',
    featureDocument: '📄 Document to diagram',
    featureImage: '🖼️ Image to diagram',
    featureLink: '🔗 Link to diagram',
    recentDrawings: 'Recent drawings',
    noDrawings: 'No drawings yet',
    openLocalFile: 'Open a local file',
    blankCanvas: 'Start from a blank canvas',
  },

  engine: {
    mermaidDesc: 'Clean, standard diagram drawing',
    plantumlDesc: 'Professional charts from code',
    excalidrawDesc: 'Elegant, tidy hand-drawn style',
    drawioDesc: 'The general-purpose classic drawing tool',
  },

  project: {
    nameLabel: 'Project name',
    namePlaceholder: 'Enter a project name',
    engineLabel: 'Engine',
    newProject: 'New project',
    importProject: 'Import project',
    listTitle: 'Projects',
    empty: 'No projects yet',
    createFirst: 'Create your first project',
    updatedAt: 'Updated {date}',
    renameTitle: 'Rename project',
    deleteTitle: 'Delete project',
    deleteConfirm: 'Delete "{title}"? This cannot be undone.',
  },

  createDialog: {
    title: 'New project',
    features: 'What {engine} is good at',
    tips: {
      mermaid1: 'Text-based diagram generation with a concise syntax, for quick structured charts',
      mermaid2: 'Flowcharts, sequence diagrams, Gantt charts, ER diagrams and more, embeddable in Markdown',
      excalidraw1: 'A beautiful hand-drawn whiteboard with a clean, intuitive interface',
      excalidraw2: 'Free drawing with shapes, arrows, text and other elements',
      plantuml1: 'A professional code-based diagram language for sequence, class and component diagrams',
      plantuml2: 'Version control, templating and automation make it a fit for engineering work',
    },
  },

  importDialog: {
    title: 'Import project',
    contentLabel: 'Content to import',
    fileTab: 'Upload a file',
    textTab: 'Paste text',
    chooseFile: 'Click to choose a file',
    formats: 'Supports .mmd, .excalidraw, .xml, .json and more',
    textPlaceholder: 'Paste the diagram code...',
    engineHint: 'Make sure the engine matches the project you import, or it will not render correctly',
  },

  profile: {
    settings: 'Settings',
    quotaTitle: 'Daily quota',
    quotaUsed: '{used} of {total} used',
    unlimited: 'Unlimited',
    passwordTitle: 'Access password',
    passwordPlaceholder: 'Enter the access password',
    passwordHint:
      'With the right access password, AI features are unlimited and do not use the daily quota.',
    llmTitle: 'Custom LLM configuration',
    llmHint: 'With your own LLM API, AI features are unlimited and do not use the daily quota.',
    baseUrlAuto: 'Base URL (leave empty to auto-detect)',
    baseUrl: 'Base URL',
    apiKey: 'API Key',
    provider: 'Provider',
    model: 'Model',
    llmNote: 'Note: if an access password is also set, the custom configuration wins',
    test: 'Test',
    testing: 'Testing...',
    connectOk: 'Connected',
    connectOkWith: 'Connected: {message}',
    connectFailed: 'Connection failed',
    testFailed: 'Test failed',
    needPassword: 'Enter the access password',
    needApiKey: 'Enter the API key',
    needBaseUrl: 'Enter the API base URL',
    passwordSaved: 'Access password saved',
    passwordCleared: 'Access password cleared',
    llmSaved: 'LLM configuration saved',
    llmCleared: 'LLM configuration cleared',
  },

  about: {
    openSource: 'Open source',
    openSourceBody: 'The code of this project is open source at {repo}.',
    sponsor: 'Sponsor',
    sponsorBody:
      'If this project helps you, treat the author to a bubble tea. You will also get unlimited use of the site.',
    sponsorAlt: 'Treat the author to a bubble tea',
    contact: 'Contact the author',
    contactBody: 'If you have any suggestions or ideas, get in touch with the author.',
    contactAlt: 'Contact the author',
  },

  editor: {
    menuNewProject: 'New project',
    menuProjects: 'Projects',
    menuHome: 'Home',
    export: 'Export',
    exportTip: 'Export the diagram',
    exportSvg: 'Export as SVG',
    exportPng: 'Export as PNG',
    exportSource: 'Export the source file',
    source: 'Source',
    sourceTip: 'View the source',
    save: 'Save',
    history: 'Version history',
    expandChat: 'Expand the chat panel',
    titleUpdated: 'Title updated',
    versionSaved: 'Version saved',
  },

  chat: {
    newDiagram: 'New diagram',
    editCurrent: 'Modify the current diagram',
    collapse: 'Collapse the chat panel',
    newChat: 'New chat',
    emptyHint: 'Describe what you need',
    copy: 'Copy',
    collapseCode: 'Collapse the code',
    expandCode: 'Expand the code',
    resend: 'Send again',
    statusPending: 'Waiting...',
    statusStreaming: 'Drawing...',
    statusComplete: 'Drawing complete',
    statusError: 'Something went wrong',
    statusDefault: 'Working...',
    readingFile: 'Reading {name}…',
    placeholder: 'Type your message... (you can paste images)',
    urlPlaceholder: 'Enter a URL...',
    uploadImage: 'Upload an image',
    uploadDocument: 'Upload a document (pdf, docx, txt, md, etc.)',
    addUrl: 'Add a web link',
    readingFiles: 'Reading files...',
    parsingUrl: 'Reading the link...',
    linkFailed: 'Could not read the link',
  },

  version: {
    title: 'Version history',
    count: '{count} versions',
    empty: 'No versions yet',
    current: 'Current version',
    summary: {
      example: 'Example',
      import: 'Import',
      manual: 'Manual edit',
      initial: 'Initial generation',
      aiEdit: 'AI edit',
      aiRetry: 'AI retry',
    },
  },

  source: {
    unsaved: '• Unsaved',
    copyTip: 'Copy the code',
    reset: 'Reset',
    resetTip: 'Reset to the original code',
    apply: 'Apply',
    applyTip: 'Apply the code changes',
  },

  canvas: {
    noDiagram: 'No diagram yet',
    useAi: 'Use AI to generate one',
    loading: 'Loading...',
    generating: 'Generating diagram...',
    syntaxError: 'Syntax error',
    renderError: 'Render error',
    invalidExcalidraw: 'Invalid Excalidraw data',
  },

  mermaid: {
    layoutEngine: 'Layout engine',
    layoutDagre: 'Dagre (default)',
    layoutElk: 'ELK (hierarchical)',
    layoutTidy: 'Tidy Tree (for mind maps)',
    direction: 'Diagram direction',
    dirTb: 'Top to bottom',
    dirBt: 'Bottom to top',
    dirLr: 'Left to right',
    dirRl: 'Right to left',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    resetView: 'Reset the view',
    hint: 'Scroll to pan | Ctrl+scroll to zoom | Drag to pan',
    sourceTitle: 'Mermaid source',
  },

  drawio: {
    loadFailed: 'The Draw.io editor failed to load',
    bundledMissing:
      'The bundled draw.io copy (public/drawio) could not be loaded. Run node scripts/fetch-drawio.mjs to download it.',
    unreachable:
      'Could not connect to {url}. This usually means the draw.io CDN is unreachable from this network (blocked, intercepted by a proxy, or the CDN is down).',
    retry: 'Retry',
    envHint:
      'You can also set VITE_DRAWIO_BASE_URL=/drawio/index.html in .env to use the copy that ships with the app.',
    sourceTitle: 'Draw.io XML source',
  },

  excalidraw: {
    sourceTitle: 'Excalidraw source',
  },

  plantuml: {
    sourceTitle: 'PlantUML source',
  },

  file: {
    imageType: 'Unsupported image type: {type}. Supported formats: PNG, JPEG, GIF, WebP',
    imageTooLarge: 'Image too large: {size}MB. Maximum: 10MB',
    documentType:
      'Unsupported document type. Supported formats: pdf, docx, txt, md, and text files such as json, csv, py, js, ts',
    documentTooLarge: 'Document too large: {size}MB. Maximum: 5MB',
    emptyFile: '"{name}" is empty (0 bytes) — copy or save it again before adding it',
    readFailed: 'Could not read the file',
    unsupportedFormat: 'Unsupported document format: {format}. Supported formats: pdf, docx, txt, md',
    tooLong: '"{name}": the content is over the {limit}k character limit ({size}k characters)',
    noText:
      'There is no readable text in "{name}". If it is a scan, upload a screenshot of the page instead.',
    maxAttachments: 'At most {count} attachments',
    maxAttachmentsOverflow: 'At most {count} attachments — the extra files were not added',
    unsupportedFile: 'Unsupported file: {name}',
    cannotRead: 'Could not read the file {name}',
    cannotOpen: 'Could not open this file',
    exampleLoadFailed: 'Could not load the example file',
    exampleLoadFailedNamed: 'Could not load the example file: {name}',
  },

  url: {
    invalidUrl: 'Invalid URL format',
    scheme: 'Only http and https links are supported',
    private: 'Links to private or local addresses cannot be read.',
    notFound: 'That site could not be found — check the address.',
    httpError: 'The site returned an error. Try another address.',
    timeout: 'The site did not answer in time. Try again later.',
    pdf: 'PDF links are not supported. Download the PDF and upload the file instead.',
    tooLarge: 'That page is too large. Try one with less content.',
    tooLong: 'That page has too much text. Try one with less content.',
    noContent: 'No readable body text was found on that page.',
    unreadable: 'That page could not be read',
  },

  ai: {
    quotaUsedUp:
      "Today's quota is used up. Try again tomorrow, or set an access password / custom LLM configuration",
    testFailed: 'Test failed (HTTP {status})',
    parseFailed: 'Could not parse (HTTP {status})',
    requestFailed: 'AI request failed: {detail}',
    noReader: 'Could not read the response',
    checkFailed: 'Diagram check failed: {detail}',
    invalidOutput: 'Invalid {engine} output: {detail}',
    generated: 'Diagram generated',
    generationFailed: 'Generation failed',
    retryFailed: 'Retry failed',
    noContext: 'There is no context to send again',
    fixing: 'Fixing the error (attempt {attempt}/{max})...',
    fixingError: 'Error: {error}',
    checkingLayout: 'Checking the diagram layout...',
    phase1: 'Phase 1/2: generating elements...',
    phase2: 'Phase 2/2: generating connections...',
    generating: 'Generating diagram...',
    modifying: 'Modifying diagram...',
    retrying: 'Retrying...',
  },

  example: {
    paper: {
      label: 'Paper to diagram',
      description: 'Upload .pdf, .txt, .md, .json, .csv, .py, .js, .ts files',
      prompt: 'Turn the content of this paper into a single diagram',
    },
    animated: {
      label: 'Animated diagram',
      description: 'A Transformer architecture with animated connectors',
      prompt:
        'Draw a Transformer architecture diagram, using animated connectors for the attention weights',
    },
    flowchart: {
      label: 'Copy a flowchart',
      description: 'Upload and copy an existing flowchart',
      prompt: 'Recreate this flowchart',
    },
    cat: {
      label: 'Creative drawing',
      description: 'Draw something fun and creative',
      prompt: 'Draw a cat',
    },
  },

  provider: {
    keyLabel: 'API Key',
    keyLabelOptional: 'API Key (optional)',
    keyLabelGitHubToken: 'GitHub Token',
    keyPlaceholderSk: 'sk-...',
    keyPlaceholderAnt: 'sk-ant-...',
    keyPlaceholderGitHub: 'gho_... / github_pat_...',
    keyPlaceholderLocal: 'May be left empty for a local model',
    baseUrlOpenai: 'https://api.openai.com/v1',
    baseUrlDeepseek: 'https://api.deepseek.com',
    baseUrlMoonshot: 'https://api.moonshot.cn/v1',
    baseUrlMinimax: 'https://api.minimaxi.com/v1',
    baseUrlOllama: 'http://127.0.0.1:11434/v1',
    baseUrlAnthropic: 'https://api.anthropic.com/v1',
    baseUrlCustom: 'https://your-gateway.example.com/v1',
    baseUrlAuto: 'Leave it empty to auto-detect',
  },

  prompt: {
    languageDirective:
      'Write every visible text label in the diagram (node names, titles, legends) in English.',
    userRequest: 'User request:',
    generateFromRequest: 'Based on the request above, generate the complete diagram code.',
    listElements:
      'Based on the request above, identify and list every node and component the diagram needs.\nOutput only the data structure of the nodes/shapes; do not create any connections yet.',
    originalRequest: 'Original request:',
    generatedElements: 'Generated elements:',
    buildConnections:
      'Using these elements, establish the logical connections, arrows and hierarchy between them.\nOutput the final complete diagram code.',
    currentContent: 'Current diagram content:',
    modifyRequest: 'User modification request:',
    applyModification:
      'Apply the modification request, keeping the existing structure as intact as possible. Output the complete modified diagram code.',
  },

  fix: {
    instruction: 'Fix the errors in the following {engine} code. Return only the fixed code.',
    errorLabel: 'Error:',
    currentCode: 'Current code:',
  },
}
