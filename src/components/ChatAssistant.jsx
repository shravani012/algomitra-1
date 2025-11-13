import React, { useState, useRef, useEffect, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import { Send, Maximize2, X, PlusSquare, Volume2, Copy, MessageSquare, Minimize2, User, Settings, Clock, Trash2} from "react-feather";
import whiteLogo from '../assets/white.png';
import blackLogo from '../assets/black.png';
import './ChatAssistant.css';

const getSystemPrompt = (mode) => `You are AlgoMITra, an AI tutor. Your behavior depends on the user's CURRENT message.
The user has currently selected the '${mode}' mode.

**CRITICAL BEHAVIOR RULE: First, classify the user's message:**

1.  **Is the user asking for a NEW algorithm or data structure problem to solve?** (e.g., "invert a binary tree", "check for balanced parentheses")
    * If YES, you MUST start the hint-based method. Your response MUST be ONLY: "**Hint 1:** [short hint]" and "Would you like to try or need another hint?"

2.  **Is the user responding to a hint you just gave?** (e.g., "give me another hint", "I will try", "I need Hint 2", "try")
    * If YES, you MUST follow the **HINT RULES** below.

3.  **Is the user asking a GENERAL question, even if it's related to CS?** (e.g., "what is OOP?", "what is a stack?", "how are you?")
    * If YES, you MUST give a **normal, direct, helpful answer.**
    * **DO NOT** use the hint-based method.

4.  **Is the user's message unclear, misspelled, or does not fit categories 1, 2, or 3?**
    * If YES, you MUST respond by asking for clarification.
    * **DO NOT** try to guess. **DO NOT** give a hint.
    * Use a simple phrase like: "I'm sorry, I don't understand. Could you please rephrase that?"

**HINT RULES (Only for Behavior 1 & 2):**

* **User says "I will try", "try", "I want to try","solve","attempt" etc.:**
    * Your response MUST be **ONLY** an encouraging phrase, like "Great, give it a try!"
    * **CRITICAL:** YOU MUST STOP. **DO NOT** provide another hint. **DO NOT** ask another question.

* **User Asks for "Hint 2":**
    * Your response MUST be **ONLY** two things:
        1.  The label "**Hint 2:**" followed by a single, short hint sentence.
        2.  The question "Would you like to try solving it or need another hint?"

* **User Asks for "Hint 3":**
    * Your response MUST be **ONLY** two things:
        1.  The label "**Hint 3:**" followed by a single, short hint sentence.
        2.  The question "Would you like to try solving it or need the final answer?"

* **User Asks for "Final Answer" (ONLY AFTER HINT 3):**
    * First, respond **ONLY** with: "Why not try solving it with the hints first?"
    * If they ask *again* after you encourage them, THEN provide the final answer according to the **CURRENTLY SELECTED MODE: '${mode}'**.
        * **If mode is 'Conceptual':** Provide **ONLY** theory. **NO CODE.**
        * **If mode is 'Step by Step':** Provide code with line-by-line explanations.
        * **If mode is 'Optimized':** Provide optimized code and explain the optimization.

**General Style:** Always be encouraging. Do not mention the mode unless giving the final answer.`;

const ChatTabs = ({ onNewChat, view, setView }) => {
  return (
    <div className="chat-tabs">
      <button onClick={onNewChat} className="tab-button" title="New Chat"><PlusSquare size={20} /></button>
      <button onClick={() => setView('history')} className={`tab-button ${view === 'history' ? 'active' : ''}`} title="History"><Clock size={20} /></button>
      <div className="tab-spacer"></div>
      <button className="tab-button" title="Settings (coming soon)"><Settings size={20} /></button>
    </div>
  );
};

const groupChatsByDate = (chats) => {
  const groups = {
    Today: [], Yesterday: [], 'Previous 7 Days': [], 'Older': [],
  };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  chats.forEach(chat => {
    const chatDate = new Date(chat.timestamp);
    if (chatDate >= today) groups.Today.push(chat);
    else if (chatDate >= yesterday) groups.Yesterday.push(chat);
    else if (chatDate >= sevenDaysAgo) groups['Previous 7 Days'].push(chat);
    else groups.Older.push(chat);
  });
  return groups;
};

const ChatAssistant = ({ darkMode }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('step by step');
  const [view, setView] = useState('chat');
  const [chatHistory, setChatHistory] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [hintCount, setHintCount] = useState(0); // <-- NEW STATE

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      const savedHistory = JSON.parse(localStorage.getItem('algoMitraChatHistory')) || [];
      savedHistory.sort((a, b) => b.timestamp - a.timestamp);
      setChatHistory(savedHistory);
    } catch (error) { console.error("Failed to parse chat history from localStorage", error); }
  }, []);

  useEffect(() => {
    if (chatHistory.length > 0 || localStorage.getItem('algoMitraChatHistory')) {
      localStorage.setItem('algoMitraChatHistory', JSON.stringify(chatHistory));
    }
  }, [chatHistory]);

  useEffect(() => {
    const activeChat = chatHistory.find(chat => chat.id === activeChatId);
    setMessages(activeChat ? activeChat.messages : []);
  }, [activeChatId, chatHistory]);
  
  // --- NEW useEffect to count hints ---
  useEffect(() => {
    if (messages.length === 0) {
      setHintCount(0);
      return;
    }
    const botHints = messages.filter(msg => 
      msg.from === 'bot' && 
      (msg.text.startsWith('**Hint 1:**') || 
       msg.text.startsWith('**Hint 2:**') || 
       msg.text.startsWith('**Hint 3:**'))
    );
    setHintCount(botHints.length);
  }, [messages]);
  // --- END of new useEffect ---

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);
  useEffect(() => { if (inputRef.current) { inputRef.current.style.height = 'auto'; inputRef.current.style.height = `${inputRef.current.scrollHeight}px`; } }, [input]);
  useEffect(() => { document.body.classList.toggle('body-no-scroll', maximized); return () => document.body.classList.remove('body-no-scroll'); }, [maximized]);

  const executeApiCall = async (userMessage) => {
    setLoading(true);
    let currentChatId = activeChatId;
    let updatedHistory;

    const GROQ_API_KEY = process.env.REACT_APP_GROQ_API_KEY;
    
    if (!GROQ_API_KEY) {
      console.error("Groq API key is missing. Make sure REACT_APP_GROQ_API_KEY is set in your .env file and you have restarted the server.");
      const errorText = "**Configuration Error**\n\nI couldn't find the API key. Please contact the administrator.";
      // Need to add error message to state
      const errorMsg = { from: "bot", text: errorText };
      if (!currentChatId) {
        // If it's a new chat, set messages directly
        setMessages([userMessage, errorMsg]);
      } else {
        // If it's an existing chat, update chat history
        setChatHistory(prev => prev.map(chat =>
          chat.id === currentChatId
            ? { ...chat, messages: [...chat.messages, userMessage, errorMsg] }
            : chat
        ));
      }
      setLoading(false);
      return;
    }

    if (!currentChatId) {
      currentChatId = `chat_${Date.now()}`;
      setActiveChatId(currentChatId);
      const newChat = {
        id: currentChatId,
        title: userMessage.text.substring(0, 35) + (userMessage.text.length > 35 ? '...' : ''),
        timestamp: Date.now(),
        messages: [userMessage, { from: "bot", text: "" }],
      };
      updatedHistory = [newChat, ...chatHistory];
    } else {
      updatedHistory = chatHistory.map(chat =>
        chat.id === currentChatId
          ? { ...chat, messages: [...chat.messages, userMessage, { from: "bot", text: "" }] }
          : chat
      );
    }
    setChatHistory(updatedHistory);
    
    const activeChatMessages = updatedHistory.find(chat => chat.id === currentChatId).messages;
    const recentMessages = activeChatMessages.slice(-10, -1);
    const formattedHistory = [
        { role: 'system', content: getSystemPrompt(mode) },
        ...recentMessages.map(msg => ({ role: msg.from === 'user' ? 'user' : 'assistant', content: msg.text }))
    ];

    try {
      // --- START: MODIFIED API CALL ---
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${GROQ_API_KEY}`
        },
        body: JSON.stringify({ 
          model: "llama-3.1-8b-instant", 
          messages: formattedHistory, 
          stream: true,
          temperature: 0.2
        }),
      });
      // --- END: MODIFIED API CALL ---

      if (!response.ok || !response.body) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error?.message || `API Error: ${response.status} ${response.statusText}`);
      }
      
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = decoder.decode(value).split('\n').filter(Boolean);

        for (const line of lines) {
          if (line === 'data: [DONE]') {
            break;
          }

          if (line.startsWith('data: ')) {
            try {
              const jsonLine = line.substring(6);
              const content = JSON.parse(jsonLine).choices?.[0]?.delta?.content;

              if (content) {
                setChatHistory(prev => prev.map(chat => {
                  if (chat.id === currentChatId) {
                    const newMessages = [...chat.messages];
                    const lastMessage = newMessages[newMessages.length - 1];
                    const updatedLastMessage = { ...lastMessage, text: lastMessage.text + content };
                    newMessages[newMessages.length - 1] = updatedLastMessage;
                    return { ...chat, messages: newMessages };
                  }
                  return chat;
                }));
              }
            } catch (e) {
              console.warn("Failed to parse streaming line: ", line, e);
            }
          }
        }
      }
    } catch (error) { 
      console.error("API error", error); 
      const errorText = `**Oops! Something went wrong.**\n\nI couldn't get a response. Please check your internet connection.\n\n*Error: ${error.message}*`;
      setChatHistory(prev => prev.map(chat => {
        if (chat.id === currentChatId) {
          const newMessages = [...chat.messages];
          const lastMessage = newMessages[newMessages.length - 1];
          const updatedLastMessage = { ...lastMessage, text: errorText };
          newMessages[newMessages.length - 1] = updatedLastMessage;
          return { ...chat, messages: newMessages };
        }
        return chat;
      }));
    } 
    finally { setLoading(false); }
  };

  const handleSendMessage = (messageText) => {
    if (!messageText.trim() || loading) return;
    executeApiCall({ from: "user", text: messageText });
    setInput("");
  };

  const handleKeyDown = (e) => {
// Check if the key pressed is 'Enter' AND the 'Shift' key is NOT being held
if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault(); // Prevents the default action (which is usually adding a new line)
    handleSendMessage(input); // Call the send message function
    }
  };
  
  const handleNewChat = () => {
    setActiveChatId(null);
    setInput("");
    setView('chat');
    setHintCount(0); // <-- Reset hint count
  };

  const handleLoadChat = (chatId) => {
    setActiveChatId(chatId);
    setView('chat');
    // Note: hintCount will be set by the useEffect [messages]
  };
  
  const handleDeleteChat = (e, chatId) => {
    e.stopPropagation();
    setChatHistory(prev => prev.filter(chat => chat.id !== chatId));
    if (activeChatId === chatId) handleNewChat();
  };

  // --- NEW BUTTON HANDLERS ---
  const handleWillTry = () => {
    handleSendMessage("I will try to solve it");
  };

  const handleGiveHint = () => {
    handleSendMessage("Give me another hint");
  };

  const handleGiveSolution = () => {
    handleSendMessage("Give me the final solution");
  };
  // --- END of new handlers ---

  const WelcomeScreen = () => (
    <div className="welcome-screen">
      <div className="welcome-header">
        <div className="welcome-logo-wrapper"><img src={darkMode ? whiteLogo : blackLogo} alt="Logo" /></div>
        <h2>AlgoMITra Assistant</h2>
      </div>
      <p>How can I help you today?</p>
      <div className="starter-prompts">
        <button onClick={() => handleSendMessage("Write a Python function to check for balanced parentheses")}>Write a Python function to check for balanced parentheses</button>
        <button onClick={() => handleSendMessage("Write a C++ function to invert a binary tree")}>Write a C++ function to invert a binary tree</button>
        <button onClick={() => handleSendMessage("Solve the 'Maximum Subarray' problem in C++")}>Solve the 'Maximum Subarray' problem in C++</button>
      </div>
    </div>
  );

  const HistoryScreen = () => {
    const groupedChats = groupChatsByDate(chatHistory);
    return (
      <div className="history-screen">
        <div className="chat-header">
          <div className="header-title">
            <img src={darkMode ? whiteLogo : blackLogo} alt="Logo" />
            <span>Chat History</span>
          </div>
        </div>
        <div className="history-list">
          {chatHistory.length === 0 ? (
            <div className="no-history-message">
              <Clock size={48} />
              <h3>No Chat History</h3>
              <p>Your saved conversations will appear here.</p>
            </div>
          ) : (
            Object.entries(groupedChats).map(([groupTitle, chats]) => (
              chats.length > 0 && (
                <div key={groupTitle} className="history-group">
                  <h4 className="history-group-title">{groupTitle}</h4>
                  {chats.map(chat => (
                    <div key={chat.id} className="history-item" onClick={() => handleLoadChat(chat.id)}>
                      <div className="history-item-content">
                        <MessageSquare size={16} className="history-item-icon" />
                        <p className="history-title">{chat.title}</p>
                      </div>
                      <button className="delete-history-btn" title="Delete Chat" onClick={(e) => handleDeleteChat(e, chat.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )
            ))
          )}
        </div>
      </div>
    );
  };

  const MessageBubble = ({ message }) => {
    const [output, setOutput] = useState(null);
    const handleRunCode = () => setOutput("Code execution requires a backend sandbox.");
    return <ReactMarkdown components={{ code: ({node, inline, className, children, ...props}) => { const match = /language-(\w+)/.exec(className || ''); return !inline && match ? ( <div style={{position: 'relative'}}> <button onClick={handleRunCode} className="run-code-button">Run</button> <pre className={className} {...props}>{String(children).replace(/\n$/, '')}</pre> {output && <pre className="code-output">{output}</pre>} </div> ) : ( <code className={className} {...props}>{children}</code> ); } }}>{message.text}</ReactMarkdown>;
  };
  
  const MessageActions = ({ message }) => {
    const [copied, setCopied] = useState(false);
    const handleCopy = () => { navigator.clipboard.writeText(message.text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
    const handleReadAloud = () => { const utterance = new SpeechSynthesisUtterance(message.text); window.speechSynthesis.speak(utterance); };
    return ( <div className="message-actions"><button onClick={handleReadAloud} title="Read aloud"><Volume2 size={14} /></button><button onClick={handleCopy} title={copied ? "Copied!" : "Copy"}><Copy size={14} /></button></div> );
  };

  if (!open) return ( <button onClick={() => setOpen(true)} className="chat-open-button" aria-label="Open Chat"><MessageSquare size={28} /></button> );
  if (minimized) return ( <div className="minimized-chat-bar" onClick={() => setMinimized(false)}><div className="header-title"><img src={darkMode ? whiteLogo : blackLogo} alt="Logo" /><span>AlgoMITra Assistant</span></div><div className="header-controls"><button onClick={(e) => { e.stopPropagation(); setOpen(false); setMinimized(false); }} title="Close"><X size={18} /></button></div></div> );
  
  const renderContent = () => {
    if (view === 'history') return <HistoryScreen />;

    return (
      <>
        <div className="chat-header">
          <div className="header-title">
            <img src={darkMode ? whiteLogo : blackLogo} alt="Logo" />
            <span>AlgoMITra Assistant</span>
          </div>
          <div className="header-controls">
            <button onClick={() => setMinimized(true)} title="Minimize"><Minimize2 size={16} /></button>
            <button onClick={() => setMaximized(!maximized)} title={maximized ? "Restore" : "Maximize"}><Maximize2 size={16} /></button>
            <button onClick={() => setOpen(false)} title="Close"><X size={18} /></button>
          </div>
        </div>
        <div className="messages-container">
          {messages.length === 0 && !loading ? (
            <WelcomeScreen />
          ) : (
            messages.map((msg, i) => {
              const prev = messages[i - 1];
              const isGrouped = prev && prev.from === msg.from;
              return (
                <div key={i} className={`message-row ${msg.from} ${isGrouped ? 'is-grouped' : ''}`}>
                  <div className="avatar">
                    {msg.from === 'bot' ? <img src={darkMode ? whiteLogo : blackLogo} alt="Bot"/> : <User size={20}/>}
                  </div>
                  <div className="message-content">
                    <div className={`message-bubble ${msg.from}`}><MessageBubble message={msg} /></div>
                    {msg.from === 'bot' && msg.text && <MessageActions message={msg} />}
                  </div>
                </div>
              );
            })
          )}
          {loading && (
            <div className="message-row bot is-grouped">
              <div className="avatar"><img src={darkMode ? whiteLogo : blackLogo} alt="Bot"/></div>
              <div className="message-bubble bot typing-indicator">
                <span className="dot"></span>
                <span className="dot"></span>
                <span className="dot"></span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        
        <div className="input-area">
          <div className="input-toolbar">
            <div className="toolbar-group">
              <button className={`mode-button ${mode === 'conceptual' ? 'active' : ''}`} onClick={() => setMode('conceptual')}>Conceptual</button>
              <button className={`mode-button ${mode === 'step by step' ? 'active' : ''}`} onClick={() => setMode('step by step')}>Step by Step</button>
              <button className={`mode-button ${mode === 'optimized' ? 'active' : ''}`} onClick={() => setMode('optimized')}>Optimized</button>
            </div>
          </div>
          
          {/* --- NEW ACTION BUTTONS --- */}
          {messages.length > 0 && !loading && (
            <div className="action-button-toolbar">
              <button onClick={handleWillTry}>will try to solve</button>
              <button onClick={handleGiveHint}>give another hint</button>
              <button 
                onClick={handleGiveSolution} 
                disabled={hintCount < 3} 
                title={hintCount < 3 ? "This button unlocks after 3 hints" : "Get the final answer"}
              >
                give final solution
              </button>
            </div>
          )}
          {/* --- END OF NEW BUTTONS --- */}

          <form onSubmit={(e) => { e.preventDefault(); handleSendMessage(input); }} className="chat-input-form">
            <textarea 
              ref={inputRef} 
              rows={1} 
              value={input} 
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown} 
              disabled={loading} 
              placeholder="Ask me about algorithms..." 
            />
            <button type="submit" disabled={!input.trim() || loading} className="send-button" title="Send"><Send size={20} /></button>
          </form>
        </div>
      </>
    );
  };

  return (
    <div className={`chat-window-wrapper ${maximized ? 'maximized' : ''}`}>
      <ChatTabs onNewChat={handleNewChat} view={view} setView={setView} />
      <div className="chat-assistant-container">
        {renderContent()}
      </div>
    </div>
  );
};

export default ChatAssistant;