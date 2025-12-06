import React, { useState, useEffect, useRef, Fragment } from "react";
import SimpleBar from "simplebar-react";
import classNames from "classnames";
import Layout from "@/layout/app";
import Section from "@/layout/global/Section";
import Container from "@/layout/global/Container";
import { chats2 } from "@/store";
import { Button, ButtonIcon, Tooltip } from "@/components";
import { PaperAirplaneIcon, ChatBubbleLeftRightIcon, EllipsisHorizontalIcon, TrashIcon, ShareIcon, PencilSquareIcon, ArrowPathRoundedSquareIcon, EyeIcon, ArrowDownTrayIcon, HandThumbDownIcon, HandThumbUpIcon,Bars3Icon} from "@heroicons/react/24/outline";
import { PlusCircleIcon} from "@heroicons/react/20/solid";
import { Link, useSearchParams,useNavigate } from "react-router";
import { Menu, MenuButton, MenuItems } from "@headlessui/react";
import Markdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { Gallery, Item } from 'react-photoswipe-gallery';
import { useTheme } from "@/layout/provider";
// import  {getProfile,uploadChatFile}  from "../../../../services/api";

import { LuAudioLines } from "react-icons/lu";
import { MdOutlineVideoLibrary } from "react-icons/md";
import { RiMindMap } from "react-icons/ri";
import { MdEdit } from "react-icons/md";
import { TbReportSearch } from "react-icons/tb";
import { TbCards } from "react-icons/tb";
import { MdOutlineQuiz } from "react-icons/md";
import AddDialog from "./AddDialog";
import DiscoverDialog from "./DiscoverDialog";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";

import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { getProfile,getChats, createChat, getChat, deleteChat, getMessages,streamMessage } from "@/services/api";

const ChatItem = ({ data, setListVisibility,onDelete }) => {
    let [searchParams] = useSearchParams();
    const id = searchParams.get('id');


    const handleDelete = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (window.confirm(`Are you sure you want to delete "${data.title}"?`)) {
            onDelete(data.id);
        }
    };
    
  return (
    <li className="group flex items-center justify-stretch max-w-full relative" >
        <Link to={`/app/templates/chatbot-s2?id=${data.id}`} onClick={()=> setListVisibility(false)} className={classNames({
            "flex gap-2 items-center px-4 py-3 w-full rounded-md  [&.active]:bg-[#6A4262] [&.active]:dark:bg-blue-950":true, 
            "active": data.id === id}
        )}>
            <div className="shrink-0">
                <ChatBubbleLeftRightIcon className="h-4 text-white dark:text-slate-200" />
            </div>
            <p className="text-sm text-white dark:text-slate-300 capitalize truncate">{data.title}</p>
        </Link>
        <Menu className="absolute end-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 z-10" as="div">
            <MenuButton className="h-7 w-7 bg-slate-100 dark:bg-slate-900 rounded-full flex justify-center items-center">
                <EllipsisHorizontalIcon className="h-5 text-slate-600 dark:text-slate-200" />
            </MenuButton>
            <MenuItems className="absolute end-0 top-full me-3 -mt-2 w-36 bg-white dark:bg-slate-950 shadow-xs border border-slate-200 dark:border-slate-800 rounded-lg">
                <ul className="py-2 border-slate-200 dark:border-slate-800">
                    <li>
                        <a href="#" className="flex text-xs px-4 py-2 font-medium text-slate-500 dark:text-slate-200 hover:text-blue-600 hover:dark:text-blue-600 transition-all" >
                            <PencilSquareIcon className="w-4 me-2" />
                            <span>Rename</span>
                        </a>
                        <a href="#" className="flex text-xs px-4 py-2 font-medium text-slate-500 dark:text-slate-200 hover:text-blue-600 hover:dark:text-blue-600 transition-all" >
                            <ShareIcon className="w-4 me-2" />
                            <span>Share</span>
                        </a>
                        <a href="#" className="flex text-xs px-4 py-2 font-medium text-slate-500 dark:text-slate-200 hover:text-blue-600 hover:dark:text-blue-600 transition-all" >
                            <TrashIcon className="w-4 me-2" />
                            <span>Delete</span>
                        </a>
                    </li>
                </ul>
            </MenuItems>
        </Menu>
    </li>
  )
}

function ChatBotS2() {
    const chatWindow = useRef(null);
    
    const [users,setUsers] = useState(' ');
    const [Newerror,setNewError] = useState(null);
    
    const [selectedChat, setSelectedChat] = useState('');
    const [mobile, setMobile] = useState(false);
    const [listVisibility, setListVisibility] = useState(false);

       const [openDialog, setOpenDialog] = useState(false);
    const handleOpen = () => setOpenDialog(true);
    const handleCloseShare = () => setOpenDialog(false);

    
    useEffect(()=>{
     const getUsers = async () => {
      try {
        const usersData = await getProfile(); // Call the imported function
        setUsers(usersData.data);
      } catch (err) {
        setNewError(err.message); 
    }
}
    getUsers();
},[]);
    const chatWindowRef = useRef(null);
    const messageInputRef = useRef(null);
    let [searchParams] = useSearchParams();
    const id = searchParams.get('id');
    const theme = useTheme();
    const navigate = useNavigate();
    const [chats, setChats] = useState([]);
    const [messages, setMessages] = useState([]);
    const [loadingChats, setLoadingChats] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sendingMessage, setSendingMessage] = useState(false);
    const [currentChatId, setCurrentChatId] = useState(null);
    const [error, setError] = useState(null);
    const [errorMessage,setErrorMessage] = useState(null);

    useEffect(() => {
        const handleMobile = () => {
            if (window.innerWidth < 1140) {
                setTimeout(setMobile(true), 3000);
            } else {
                setMobile(false);
                setListVisibility(false);
            }
        }
    
        handleMobile();
        window.addEventListener('resize', handleMobile);
        return () => {
            window.removeEventListener('resize', handleMobile);
        };
    }, []);

    // Effect to scroll chat window to bottom when messages change
    useEffect(() => {
        if (chatWindowRef.current) {
            // 
            const scrollableNode = chatWindowRef.current.getScrollElement();
            if(scrollableNode) {scrollableNode.scrollTop = scrollableNode.scrollHeight;}   
             
        }
    }, [messages, selectedChat]);

    useEffect(() => {
        const fetchChats = async () => {
            setLoadingChats(true);
            setError(null);
            try {
                const response = await getChats(); //
                setChats(response.data);
            } catch (err) {
                console.error("Error fetching chats:", err);
                setError("Failed to load chats. Please try again.");
            } finally {
                setLoadingChats(false);
            }
        };

        fetchChats();
    }, []);

    useEffect(() => {
           
    const fetchSelectedChatData = async () => {
        if (id && !sendingMessage) {  // Add this check to skip during sending
            setLoadingMessages(true);
            setError(null);
            setSelectedChat(null);
            
            try {
                const chatResponse = await getChat(id);
                setSelectedChat(chatResponse.data);
                // setVisibleAttachFile(true);
                const messagesResponse = await getMessages(id);
                setMessages(messagesResponse.data);
            } catch (err) {
                console.error("Error fetching selected chat/messages:", err);
                setError("Failed to load chat history. It might not exist or you don't have access.");
                setSelectedChat(null);
                setMessages([]);
            } finally {
                setLoadingMessages(false);
            }
        } else if (!id) {
            setSelectedChat(null);
            setMessages([]);
        }
    };

    fetchSelectedChatData();
}, [id]);

const handleCreateNewChat = async () => {
        setError(null);
        try {
            const response = await createChat({ title: "New Conversation"}); //
            const newChat = response.data; 
            setChats(prevChats => [newChat, ...prevChats]); // chat history 
            //  setVisibleAttachFile(true);
            navigate(`/app/templates/chatbot-s2?id=${newChat.id}`);
            setListVisibility(false); // mobile sidebar visibility
            return newChat; // Return the new chat object
        } catch (err) {
            console.error("Error creating new chat:", err);
            setError("Failed to create new chat. Please try again.");
            throw err; // Re-throw to be caught by the calling function
        }
    };

  
   const handleStreamedMessage = async () => {
  const messageText = messageInputRef.current.textContent.trim(); //sending message

  if (!messageText) return;

  setSendingMessage(true);
  setError(null);

  let currentChat = selectedChat;

  // 👇 Create new chat if none selected
  if (!currentChat && !selectedChat) {
    try {
      currentChat = await handleCreateNewChat();
      console.log("New chat created:", currentChat);
      setSelectedChat(currentChat); // update UI state
    } catch (error) {
      console.error("Chat creation failed:", error);
      setSendingMessage(false);
      return;
    }
  }

  // ✅ Ensure currentChat has a valid id
  if (!currentChat.id) {
    console.error("❌ currentChat.id is missing:", currentChat);
    setSendingMessage(false);
    return;
  }

  const tempMessageId = `temp-user-${Date.now()}`;

  const newUserMessage = {
    _id: tempMessageId,
    role: "user",
    content: messageText,
    timestamp: new Date().toISOString(),
  };
  setMessages((prev) => [...prev, newUserMessage]);
  messageInputRef.current.textContent = "";

  const tempAssistantMessage = {
    _id: `temp-ai-${Date.now()}`,
    role: "assistant",
    content: "",
    timestamp: new Date().toISOString(),
  };
  setMessages((prev) => [...prev, tempAssistantMessage]);

  try {
    //The `chunk` received here is the full object yielded from Python (e.g., {"type": "text", "data": ...})
    await streamMessage(currentChat.id, { content: messageText }, (rawChunk) => {
      
      let chunk;
      let streamedText = '';

      // 🛑 CRITICAL FIX: Attempt to parse the raw string chunk into a JS object
      try {
          // If rawChunk is already an object (from the old project working), this will fail harmlessly
          // If rawChunk is a JSON string (the new project's issue), this will create the object.
          chunk = (typeof rawChunk === 'string' && rawChunk.trim().startsWith('{')) 
                    ? JSON.parse(rawChunk) 
                    : rawChunk;
      } catch (e) {
          console.warn("Could not parse stream chunk as JSON:", rawChunk, e);
          // If parsing fails, treat it as raw text or skip the chunk
          streamedText = String(rawChunk); 
          chunk = null; // Prevent the main logic from running on a bad object
      }
      
      // Now use the robust extraction logic on the *parsed* object 'chunk'

      if (chunk) {
          // 1. Try to extract the text from the complex structure (RAG/Web Search)
          if (chunk.type === 'text' && chunk.data && typeof chunk.data === 'object' && chunk.data.answer) {
              streamedText = chunk.data.answer;
          }
          // 2. Try to extract the text from the simpler structure (General/Image)
          else if (chunk.type === 'text' && typeof chunk.data === 'string') {
              streamedText = chunk.data;
          }
      } 
      // If parsing failed above, streamedText already has the fallback string

      // Append the extracted STRING content
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === tempAssistantMessage._id
            ? { ...msg, content: msg.content + streamedText }
            : msg
        )
      );
    });
    if (currentChat.title === "New Conversation" || selectedChat?.title === "New Conversation") {
        const updatedChatResponse = await getChat(currentChat.id);
        const updatedChat = updatedChatResponse.data;

        // 1. Update the selectedChat state (to show the new title in the main area if you render it)
        setSelectedChat(updatedChat);

        // 2. Update the chats list state (to show the new title in the sidebar)
        setChats(prevChats => prevChats.map(chat => 
            chat.id === currentChat.id ? updatedChat : chat
        ));
        
        // 3. Optional: Ensure the new title is immediately visible in the sidebar 
        // by making sure the 'chats' state update triggers a re-render of ChatItem.
    }
    // ✨ END NEW
  } catch (err) {
    console.error("Streaming error:", err);
    setMessages((prev) =>
      prev.map((msg) =>
        msg._id === tempAssistantMessage._id
          ? { ...msg, content: "⚠️ AI failed to respond." }
          : msg
      )
    );
  } finally {
    setSendingMessage(false);
  }
};

const handleInsertText = (text) => {
  if (messageInputRef.current) {
    // append to existing text (or replace if you prefer)
    messageInputRef.current.textContent =
      (messageInputRef.current.textContent?.trim() || "") +
      (messageInputRef.current.textContent ? " " : "") +
      text;

    // move cursor to end
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(messageInputRef.current);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);

    messageInputRef.current.focus();
  }
};

const handleSendMessage = async () => {
        const messageText = messageInputRef.current.textContent.trim();
        
        if (!messageText && !selectedChat) {
            return; // Don't send empty messages
        }

        setSendingMessage(true);
        setError(null);

        let currentChat = selectedChat;
        const tempMessageId = `temp-user-${Date.now()}`; // Generate a temporary ID

        // If no chat is selected, create a new one first
        if (!currentChat) {
            try {
                currentChat = await handleCreateNewChat();
                        } catch (createError) {
                setSendingMessage(false);
                return; // Stop if chat creation failed
            }
        }

        // Optimistically add user message to UI
        const newUserMessage = {
            id: `temp-user-${Date.now()}`,
            chat_id: currentChat.id,
            role: "user",
            content: messageText,
            timestamp: new Date().toISOString()
        };
        setMessages(prevMessages => [...prevMessages, newUserMessage]);
        messageInputRef.current.textContent = ''; // Clear input field

        try {
            const response = await sendMessage(currentChat.id, { content: messageText }); //
            const { userMessage, assistantMessage } = response.data;

            setMessages(prevMessages => {
                const updatedMessages = prevMessages.filter(msg => msg.id !== newUserMessage.id);
                return prevMessages.map(msg =>
                    msg.id === tempMessageId ? userMessage : msg
                ).concat(assistantMessage);
            });

            // If it was the first message in a newly created chat, update the chat title in the list
            if (currentChat.title === "New Conversation" && assistantMessage.content) {
                const updatedChatResponse = await getChat(currentChat.id); //
                setSelectedChat(updatedChatResponse.data);

                setChats(prevChats => prevChats.map(chat => 
                    chat.id === currentChat.id ? updatedChatResponse.data : chat
                ));
            }

        } catch (err) {
            console.error("Error sending message:", err);
            setError("Failed to send message. Please try again.");
            setMessages(prevMessages => prevMessages.filter(msg => msg.id !== tempMessageId));
        } finally {
            setSendingMessage(false);
        }
    };

const handleDeleteChat = async (chatIdToDelete) => {
        setError(null);
        try {
            await deleteChat(chatIdToDelete); //
            setChats(prevChats => prevChats.filter(chat => chat.id !== chatIdToDelete));
            if (id === chatIdToDelete) {
                // setVisibleAttachFile(false);
                navigate('/app/templates/chatbot-s2');
            }
        } catch (err) {
            console.error("Error deleting chat:", err);
            setError("Failed to delete chat. Please try again.");
        }
    };

    // useEffect(() => {
    //     if (id !== undefined || null || "") {
    //         let selectedChatbot = chats2.find((item) => item.id === id);
    //         setSelectedChat(selectedChatbot);
    //     }else{
    //         setSelectedChat('')
    //     };
    // }, [searchParams]);
    return (
        <Layout title="Chat Bot">
            <Section className="py-5  xl:py-10  overflow-auto scroll-smooth">
                <Container>
                    <div className="flex flex-wrap gap-x-8   xl:flex-nowrap min-h-[calc(100vh-theme(space.52))] max-h-[calc(100vh-theme(space.52))] max-xl:max-h-[calc(100vh-theme(space.40)-theme(space.2))] max-xl:min-h-[calc(100vh-theme(space.40)-theme(space.2))]">
                        {listVisibility &&<div onClick={()=>{ setListVisibility(false) }} className="fixed inset-0 bg-slate-950/50 z-[1019] xl:hidden"></div>}
                        <div className={classNames({
                            "fixed start-0 z-[1020] top-[calc(theme(space.16)+theme(space.1))] bottom-0 w-[calc(100%-40px)] max-xl:max-w-80 xl:w-[360px] xl:static shrink-0  xl:translate-x-0":true,
                            "transition-transform": mobile,
                            "-translate-x-full":theme.direction === 'ltr',
                            "translate-x-full":theme.direction === 'rtl',
                            "translate-x-0":listVisibility
                        })}>
                            <div className="flex flex-col justify-stretch  h-full xl:rounded-lg bg-[#321236] dark:bg-slate-950 border border-[#F75384] dark:border-slate-800">
                                <div className="px-4 sm:px-7 pt-4 sm:pt-7">
                                    <button onClick={handleCreateNewChat} className="flex items-center gap-x-2 text-[#F75384] text-sm w-full text-start">
                                        <PlusCircleIcon className="h-4" />
                                        <span>New Conversation</span>
                                    </button>
                                </div>
                                <SimpleBar ref={chatWindowRef} className="p-4 sm:p-7 h-full overflow-auto grow">
                                    {loadingChats ? (
                                        <p className="text-white dark:text-slate-300 text-center">Loading chats...</p>
                                    ) : error ? (
                                        <p className="text-red-500 text-center">{error}</p>
                                    ) : chats.length === 0 ? (
                                        <p className="text-white dark:text-slate-300 text-center">No chats found. Start a new conversation!</p>
                                    ) : (
                                        <ul className="flex flex-col -mx-4 -my-3">
                                            {chats.map((item) => (
                                                <ChatItem key={item.id} data={item} setListVisibility={setListVisibility} onDelete={handleDeleteChat} />
                                            ))}
                                        </ul>
                                    )}
                                </SimpleBar>
                              
                            </div>
                        </div>
                        <div className="w-full xl:w-[calc(100%-theme(space.8)-360px)] max-xl:h-[calc(100vh-theme(space.40)-theme(space.2))] relative">
                            <button onClick={()=>{ setListVisibility(!listVisibility) }}
                                className={classNames({
                                    "inline-flex items-center justify-center h-8 w-8 rounded-sm overflow-hidden transition-all text-slate-500 dark:text-slate-300 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 hover:dark:bg-slate-700 hover:text-slate-600 hover:dark:text-slate-200 ui-open:bg-slate-200 ui-open:dark:bg-slate-800 ui-open:text-slate-600 ui-open:dark:text-slate-200 xl:hidden absolute top-4 z-10":true,
                                    "end-0": !selectedChat,
                                    "end-4": selectedChat,
                                })} >
                                <Bars3Icon className="h-5" />
                            </button>
                            <div className="flex flex-col justify-stretch h-full">
                                {selectedChat ? (
                                    <SimpleBar ref={chatWindowRef} className="h-full overflow-auto grow rounded-lg bg-[#321236] dark:bg-slate-950 border border-[#F75384] dark:border-slate-800">
                                        <div className="flex flex-col justify-end h-full p-4 sm:p-6 -my-2.5">
                                            {loadingMessages ? (
                                                <p className="text-white dark:text-slate-300 text-center">Loading messages...</p>
                                            ) : error ? (
                                                <p className="text-red-500 text-center">{error}</p>
                                            ) : messages.length === 0 ? (
                                                <p className="text-white dark:text-slate-300 text-center">No messages yet. Start typing!</p>
                                            ) : (
                                                messages.map((item,index)=> {
                                                    const isImageMessage = item.content && item.content.startsWith("IMAGE_URL::");
                                    const imageUrl = isImageMessage ? item.content.split("::")[1] : null;                       
                                                    return(
                                                        <div key={item.id || index} className="flex flex-col py-2.5">
                                                            <div className="flex items-center gap-x-2">
                                                                <div className="inline-flex shrink-0 h-8 w-8 rounded-full overflow-hidden border-2 border-[#F75384] dark:border-slate-700">
                                                                    {item.role === 'user' && <img src={users.profile_picture_url} alt="User Avatar" />}
                                                                    {item.role === 'assistant' && <img src="/vite.svg" alt="Bot Avatar" />}
                                                                </div>
                                                                <h6 className="font-bold text-sm capitalize text-white dark:text-slate-100"> {item.role === 'user' ? 'You' : 'TB-Chatbot'}</h6>
                                                            </div>

                                                            {isImageMessage ? (
                // This block renders the image
                <div className="ps-10 w-full">
                    <div className="mt-2 max-w-sm">
                       <Dialog open={openDialog} onClose={handleCloseShare} fullWidth maxWidth="lg">
  <DialogTitle className="flex justify-between items-center dark:bg-black">
    <h1 className="text-lg font-semibold text-gray-300">Image Preview</h1>
   {/* <button onClick={async()=>{      try {
      // Fetch the image as a blob
      const response = await fetch(imageUrl);
      const blob = await response.blob();

      // Create a temporary link
      const link = document.createElement("a");
      link.href = window.URL.createObjectURL(blob);
      link.download = "quiz-image.png"; // file name
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Free memory
      window.URL.revokeObjectURL(link.href);
    } catch (error) {
      console.error("Download failed:", error);
    }  }}>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" className="h-6 w-6">
                      <path d="M352 96C352 78.3 337.7 64 320 64C302.3 64 288 78.3 288 96L288 306.7L246.6 265.3C234.1 252.8 213.8 252.8 201.3 265.3C188.8 277.8 188.8 298.1 201.3 310.6L297.3 406.6C309.8 419.1 330.1 419.1 342.6 406.6L438.6 310.6C451.1 298.1 451.1 277.8 438.6 265.3C426.1 252.8 405.8 252.8 393.3 265.3L352 306.7L352 96zM160 384C124.7 384 96 412.7 96 448L96 480C96 515.3 124.7 544 160 544L480 544C515.3 544 544 515.3 544 480L544 448C544 412.7 515.3 384 480 384L433.1 384L376.5 440.6C345.3 471.8 294.6 471.8 263.4 440.6L206.9 384L160 384zM464 440C477.3 440 488 450.7 488 464C488 477.3 477.3 488 464 488C450.7 488 440 477.3 440 464C440 450.7 450.7 440 464 440z" />
                    </svg>
                  </button> */}
  </DialogTitle>

  <DialogContent
  className="dark:bg-black"
    sx={{
      p: 0, // remove default padding
      display: "flex",
      justifyContent: "center", // horizontal center
      alignItems: "center",     // vertical center
      minHeight: "60vh",        // optional: ensures vertical centering
    }}
  >
    <img
      src={imageUrl}
      alt="Preview"
      style={{
        display: "block",
        maxWidth: "90%",   // prevent stretching
        maxHeight: "80vh", // fit viewport
        objectFit: "contain",
      }}
    />
  </DialogContent>
</Dialog>
                                  <button onClick={handleOpen}>
                            <img src={imageUrl} alt="Generated Art" className="rounded-lg border border-[#F75384] dark:border-slate-700" /></button>
                    </div>
                </div>
            ) : (
                                                            
                                                            item.content && <div className="ps-10 w-full">
                                                                <div className=" max-w-full text-white dark:text-slate-300 prose-strong:dark:text-white text-sm prose prose-code:![text-shadow:none] *:max-w-xl prose-pre:!max-w-full prose-pre:!w-full prose-pre:p-0">
                                                                    <Markdown
                                                                        children={item.content}
                                                                        components={{
                                                                        code(props) {
                                                                            const {children, className, node, inline, ...rest} = props
                                                                            const match = /language-(\w+)/.exec(className || '')
                                                                            
                                                                            return !inline && match ? (
                                                                                <>
                                                                                    <div className="flex flex-wrap justify-between px-4 py-2 bg-slate-800">
                                                                                        <h6 className="font-bold uppercase tracking-widest">{match[1]}</h6> 
                                                                                        <button className={classNames({"text-green-500": isCopied})} onClick={() => copyToClipboard(String(children))}>{isCopied ? 'Copied!' : 'Copy'}</button>
                                                                                    </div>
                                                                                    <SyntaxHighlighter
                                                                                        {...rest}
                                                                                        PreTag="div"
                                                                                        children={String(children).replace(/\n$/, '')}
                                                                                        language={match[1]}
                                                                                        useInlineStyles={false}
                                                                                        className={classNames({
                                                                                            'p-4 overflow-x-auto bg-slate-900 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-slate-600':true,
                                                                                            [`${className}`]:className
                                                                                        })}
                                                                                    />
                                                                                </>
                                                                            ) : (
                                                                            <code {...rest} className={classNames({
                                                                                'p-4':true,
                                                                                [`${className}`]:className
                                                                            })}>
                                                                                {children}
                                                                            </code>
                                                                            )
                                                                        }
                                                                        }}
                                                                    />
                                                                </div>
                                                                {item.role === 'assistant' && <ul className="pt-4 flex gap-x-2 blur-xs">
                                                                    {/* <li>
                                                                        <Tooltip content="Regenerate">
                                                                            <ButtonIcon size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-500 hover:dark:border-blue-500 hover:dark:bg-blue-500 hover:text-white hover:dark:text-white">
                                                                                <ArrowPathRoundedSquareIcon className="h-4" />
                                                                            </ButtonIcon>
                                                                        </Tooltip>
                                                                    </li> */}
                                                                    <li>
                                                                        <Tooltip content="Good Response">
                                                                            <ButtonIcon size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-500 hover:dark:border-blue-500 hover:dark:bg-blue-500 hover:text-white hover:dark:text-white">
                                                                                <HandThumbUpIcon className="h-4" />
                                                                            </ButtonIcon>
                                                                        </Tooltip>
                                                                    </li>
                                                                    <li>
                                                                        <Button size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-green-500 hover:bg-green-500 hover:dark:border-green-500 hover:dark:bg-green-500 hover:text-white hover:dark:text-white">
                                                                            Share
                                                                        </Button>
                                                                    </li>
                                                                </ul>}
                                                            </div> 
                                                )}
                                                            {item.images &&
                                                                <div className="ps-10 w-full">
                                                                    <div className="max-w-sm mt-2 border border-l-slate-200 dark:border-slate-700 p-3 rounded-lg">
                                                                        <div className="grid grid-flow-dense grid-cols-2 gap-2">
                                                                            <Gallery>
                                                                                {item.images.map((image, imageIndex) => (
                                                                                    <Item 
                                                                                        key={imageIndex}
                                                                                        original={image.src}
                                                                                        thumbnail={image.src}
                                                                                        width="1000"
                                                                                        height="1000" >
                                                                                        {({ ref, open }) => (
                                                                                            <div className="relative group">
                                                                                                <img  className="rounded-lg" src={image.src} alt="Generated Image" />
                                                                                                <div className="absolute bottom-4 end-4 translate-x-2 translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0 flex flex-col gap-px rounded-md bg-slate-200 dark:bg-slate-700 opacity-0 group-hover:opacity-100 transition-all duration-300">
                                                                                                    <button className="h-8 w-8 flex items-center justify-center first:rounded-t-md last:rounded-b-md bg-white dark:bg-slate-900 hover:dark:bg-green-600 hover:bg-green-500 text-slate-600 dark:text-white hover:text-white transition-all" ref={ref} onClick={open}>
                                                                                                        <EyeIcon className="h-4" />
                                                                                                    </button>
                                                                                                    <a className="h-8 w-8 flex items-center justify-center first:rounded-t-md last:rounded-b-md bg-white dark:bg-slate-900 hover:dark:bg-green-600 hover:bg-green-500 text-slate-600 dark:text-white hover:text-white transition-all" href={image.src} download>
                                                                                                        <ArrowDownTrayIcon className="h-4" />
                                                                                                    </a>
                                                                                                </div>
                                                                                            </div>
                                                                                        )}
                                                                                    </Item>
                                                                                ))}
                                                                            </Gallery>
                                                                        </div>
                                                                        <ul className="pt-3 flex gap-x-2">
                                                                            <li>
                                                                                <Tooltip content="Regenerate">
                                                                                    <ButtonIcon size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-500 hover:dark:border-blue-500 hover:dark:bg-blue-500 hover:text-white hover:dark:text-white">
                                                                                        <ArrowPathRoundedSquareIcon className="h-4" />
                                                                                    </ButtonIcon>
                                                                                </Tooltip>
                                                                             </li>
                                                                             <li>
                                                                                <Tooltip content="Bad Response">
                                                                                    <ButtonIcon size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-500 hover:dark:border-blue-500 hover:dark:bg-blue-500 hover:text-white hover:dark:text-white">
                                                                                        <HandThumbDownIcon className="h-4" />
                                                                                    </ButtonIcon>
                                                                                </Tooltip>
                                                                            </li>
                                                                            <li>
                                                                                <Button size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-green-500 hover:bg-green-500 hover:dark:border-green-500 hover:dark:bg-green-500 hover:text-white hover:dark:text-white">
                                                                                    Edit
                                                                                </Button>
                                                                            </li>
                                                                            <li className="ms-auto">
                                                                                <Button size="xs" className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-green-500 hover:bg-green-500 hover:dark:border-green-500 hover:dark:bg-green-500 hover:text-white hover:dark:text-white">
                                                                                    Share
                                                                                </Button>
                                                                                
                                                                            </li>
                                                                        </ul>
                                                                    </div>
                                                                </div>
                                                            }
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </SimpleBar>
                                ) : (
                                    <div className="h-full relative">
                                        <div className="pt-2 lg:pt-0.5 pb-2">
                                            <h2 className="font-bold text-3xl w-max pb-2 bg-gradient-to-r from-blue-600 to-pink-500 text-transparent bg-clip-text">Hi, {users.fullName} </h2>
                                            <h4 className="font-bold text-2xl text-gray-100 dark:text-slate-100">What can i do for you ?</h4>
                                        </div>
                                        <div className="flex flex-col gap-6">
                                            <div className="">
                                               <h5 className="font-bold text-sm mb-3 text-white dark:text-slate-100">Lets try</h5>
                                                <div className="grid grid-flow-dense grid-cols-3  gap-5">
                                                    <div className=" cursor-pointer px-4 py-3 rounded-md bg-[#321236] dark:bg-slate-950 border border-[#F75384] dark:border-slate-800" onClick={() =>  handleInsertText("Create a day-by-day itinerary for a [Number of Days]-day trip to [Destination] for [Traveler Description, e.g., a couple in our 30s] from [Start Date] to [End Date] on a [Budget, e.g., mid-range] budget; our pace is [Pace, e.g., relaxed] and we're interested in [List of Interests, e.g., history, street food, and photography], but want to avoid [Things to Avoid, e.g., crowded clubs]. Please include suggestions for [Food Preferences, e.g., authentic local food] and tips for getting around.")}>
                                                        <h6 className="font-bold text-base mb-1 text-white dark:text-slate-100">Plan a trip</h6>
                                                        <p className="text-sm line-clamp-1 text-[#F75384] dark:text-slate-300 hover:text-sky-500">Create a day-by-day itinerary for a [Number of Days]-day trip to [Destination] for [Traveler Description, e.g., a couple in our 30s] from [Start Date] to [End Date] on a [Budget, e.g., mid-range] budget; our pace is [Pace, e.g., relaxed] and we're interested in [List of Interests, e.g., history, street food, and photography], but want to avoid [Things to Avoid, e.g., crowded clubs]. Please include suggestions for [Food Preferences, e.g., authentic local food] and tips for getting around.</p>
                                                    </div>
                                                    
                                                    <div className=" cursor-pointer px-4 py-3 rounded-md bg-[#321236] dark:bg-slate-950 border border-[#F75384] dark:border-slate-800"  onClick={() =>  handleInsertText("Write some [Language] code that [describe what you want it to do]. It should take [what you give it] and give back [what you want to get].")}>
                                                        <h6 className="font-bold text-base mb-1 text-white dark:text-slate-100">Write Code for me</h6>
                                                      <p className="text-sm line-clamp-1 text-[#F75384] dark:text-slate-300 hover:text-sky-500">Write some [Language] code that [describe what you want it to do]</p>
                                                    </div>
                                                    <div className=" cursor-pointer px-4 py-3 rounded-md bg-[#321236] dark:bg-slate-950 border border-[#F75384] dark:border-slate-800" onClick={() =>  handleInsertText("Write an article about [Topic] for [Target Audience]. The tone should be [describe the tone, e.g., casual, professional, funny]. Please make sure you include these key ideas: [Key Idea 1], [Key Idea 2], and [Key Idea 3].")}>
                                                        <h6 className="font-bold text-base mb-1 text-white dark:text-slate-100">Article title</h6>
                                                        <p className="text-sm line-clamp-1 text-[#F75384] dark:text-slate-300 hover:text-sky-500">Write an article about [Topic] for [Target Audience].</p>
                                                    </div>
                                                </div>
                                            </div>
                                            <div>
                                                <h5 className="font-bold text-sm mb-2 text-white dark:text-slate-100">Or Create</h5>
                                                <div className="grid grid-flow-dense grid-cols-3 gap-5">
                                                      
                                                    <div className="cursor-pointer px-4 py-3 rounded-md  bg-[#321236] dark:bg-slate-950 border border-[#F75384] dark:border-slate-800"  onClick={() =>  handleInsertText("Generate an image of a [Subject] who is [doing an action] in a [Setting]. The scene is a [Shot type: e.g., close-up] with [Lighting: e.g., soft morning light], creating a [Mood] feel. Key colors are [Main Colors], and the style is inspired by [Artist or influence].")}>
                                                        <h6 className="font-bold text-base mb-1 text-white dark:text-slate-100">Generate Image</h6>
                                                        <p className="text-sm line-clamp-1 text-[#F75384] dark:text-slate-300 hover:text-sky-500">Generate an image of a [Subject] who is [doing an action] in a [Setting].</p>
                                                    
                                                    </div>
                                                    {/* <div className="px-4 py-3 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                                                        <h6 className="font-bold text-base mb-1 text-slate-600 dark:text-slate-100">Edit / Modify it</h6>
                                                        <p className="text-sm line-clamp-1 text-slate-500 dark:text-slate-300">Hit the edit button to modify</p>
                                                    </div> */}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <div className="pt-3">
                                    {/* <ul className="flex gap-x-2">
                                        <li>
                                            <div className="flex">
                                                <input className="appearance-none h-0 w-0 opacity-0 peer" type="radio" id="gpt-4" name="language-model" defaultChecked />
                                                <label className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-200 font-medium text-sm border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1 cursor-pointer peer-checked:cursor-default peer-checked:text-blue-600 peer-checked:border-blue-300 peer-checked:dark:border-blue-900 transition-all" htmlFor="gpt-4">GPT 4</label>
                                            </div>
                                        </li>
                                        <li>
                                            <div className="flex">
                                                <input className="appearance-none h-0 w-0 opacity-0 peer" type="radio" id="Gemini" name="language-model" />
                                                <label className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-200 font-medium text-sm border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1 cursor-pointer peer-checked:cursor-default peer-checked:text-blue-600 peer-checked:border-blue-300 peer-checked:dark:border-blue-900 transition-all" htmlFor="Gemini"><OverlayTrigger
  placement="top"
  overlay={
    <BootstrapTooltip
      id="tooltip-disabled"
      style={{
        backgroundColor: "#2c63baff",  // deep slate blue background
        color: "#fff",                // white text
        fontSize: "0.85rem",          // slightly smaller text
        padding: "8px 12px",          // more padding
        borderRadius: "6px",          // rounded corners
        boxShadow: "0px 4px 10px rgba(0,0,0,0.2)", // subtle shadow
      }}
    >
      Coming Soon!
    </BootstrapTooltip>
  }
>
  <span className="d-inline-block">
    <BootstrapButton>
       Gemini
    </BootstrapButton>
  </span>
</OverlayTrigger></label>
                                            </div>
                                        </li>
                                        <li>
                                            <div className="flex">
                                                 
                                                <input className="appearance-none h-0 w-0 opacity-0 peer" type="radio" id="Llama-3" name="language-model" />
                                                <label className="bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-200 font-medium text-sm border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1 cursor-pointer peer-checked:cursor-default peer-checked:text-blue-600 peer-checked:border-blue-300 peer-checked:dark:border-blue-900 transition-all" htmlFor="Llama-3"><OverlayTrigger
  placement="top"
  overlay={
    <BootstrapTooltip
      id="tooltip-disabled"
      style={{
        backgroundColor: "#2c63baff",  // deep slate blue background
        color: "#fff",                // white text
        fontSize: "0.85rem",          // slightly smaller text
        padding: "8px 12px",          // more padding
        borderRadius: "6px",          // rounded corners
        boxShadow: "0px 4px 10px rgba(0,0,0,0.2)", // subtle shadow
      }}
    >
      Coming Soon!
    </BootstrapTooltip>
  }
>
  <span className="d-inline-block">
    <BootstrapButton>
     Llama 3
    </BootstrapButton>
  </span>
</OverlayTrigger></label>
                                            </div>
                                             
                                        
                                        </li>
                                    </ul> */}
                                    
                                    
                                    <div className="flex py-1  items-center gap-1 mt-4 mb-2 rounded-2xl border border-[#F75384] dark:border-slate-700 bg-[#321236] dark:bg-slate-900 px-3  shadow-sm focus-within:ring-2 focus-within:ring-[#F75384]">

  {/* Editable Input */}
  <div
    contentEditable
    ref={messageInputRef}
    onKeyDown={(e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleStreamedMessage();
      }
    }}
    className="flex-1 min-h-[24px] max-h-20 overflow-y-auto  px-2 py-2 text-sm text-white dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
    placeholder="Type your message..."
  >
   
  </div>

<div className="flex items-center gap-2">
  

  

  

  {/* Send Button */}
  <button
    onClick={handleStreamedMessage}
    disabled={sendingMessage}
    className="  w-8 h-8 rounded-full bg-gradient-to-r from-[#F75384] to-[#fa9a92] text-white hover:bg-blue-700 disabled:opacity-50 transition flex items-center justify-center"
  >
    {sendingMessage ? (
      <svg
        className="animate-spin h-4 w-4 text-white"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        ></circle>
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 
            0 0 5.373 0 12h4zm2 5.291A7.962 
            7.962 0 014 12H0c0 3.042 1.135 
            5.824 3 7.938l3-2.647z"
        ></path>
      </svg>
    ) : (
      <PaperAirplaneIcon className="h-4 w-4" />
    )}
  </button>
  </div>
</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Container>
            </Section>
        </Layout>
    );
}

export default ChatBotS2;