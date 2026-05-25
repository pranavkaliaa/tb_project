import axios from 'axios';

// Create an Axios instance with a base URL for your backend
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL, // Your fast api backend URL
  // headers: {
  //   'Content-Type': 'application/json',
  // },
});
// Add a request interceptor to include the JWT token in every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
// This is the key change for the frontend. It will automatically handle logouts.
// api.interceptors.response.use(
//   // If the response is successful (status 2xx), just return it
//   (response) => response,
//   // If the response has an error
//   (error) => {
//     // Check if the error is a 401 Unauthorized
//     if (error.response && error.response.status === 401) {
//       console.error("Authentication Error: ", error.response.data.detail);

//       // 1. Remove the invalid token from local storage
//       localStorage.removeItem('jwt_token');

//       // 2. Optionally, alert the user.
//       // alert(error.response.data.detail || "Your session is invalid. Please log in again.");

//       // 3. Redirect the user to the login page.
//       // We use window.location.href to force a full page reload, which clears
//       // any other user state you might have (in Context, Redux, etc.)
//       window.location.href = '/';
//     }

//     // For all other errors, just pass them along
//     return Promise.reject(error);
//   }
// );
// --- START: New OAuth API Call ---



/**
 * Exchanges an authorization code for a JWT from the backend.
 * @param {string} provider - The OAuth provider (e.g., 'google', 'facebook').
 * @param {string} code - The authorization code from the provider.
 * @returns {Promise<AxiosResponse<{token: string}>>}
 */
export const exchangeCodeForToken = (provider, code) => api.post(`/api/auth/${provider}`, { code });

// --- END: New OAuth API Call ---

// Define API calls
export const registerUser = (userData) => api.post('/api/register', userData);
export const loginUser = (credentials) => api.post('api/login', credentials);
export const updateUserProfile = (dataToUpdate) => api.patch('/api/user/profile', dataToUpdate);

export const forgetPassword = (resetEmail) => api.post('/api/forgot-password', resetEmail);
export const Resetpassword = (resetPassword) => api.post('/api/reset-password', resetPassword);

// --- Chat API Calls ---

// --- Chat API Calls ---
// --- START: New Voice API Calls ---

/**
 * Sends audio blob to the backend for transcription.
//  * @param {Blob} audioBlob The recorded audio data.
//  * @returns {Promise<AxiosResponse<{transcript: string}>>}
//  */
// export const transcribeAudio = (audioBlob) => {
//     const formData = new FormData();
//     formData.append('file', audioBlob, 'recording.webm');
//     return api.post('/api/speech-to-text', formData, {
//         headers: { 'Content-Type': 'multipart/form-data' },
//     });
// };

// /**
//  * Sends text to the backend for speech synthesis.
//  * @param {string} text The text to be converted to speech.
//  * @returns {Promise<AxiosResponse<{audioContent: string}>>} Base64 encoded audio
//  */
// export const synthesizeSpeech = (text) => api.post('/api/text-to-speech', { text });

// // --- END: New Voice API Calls ---
// /**
//  * Fetches all chats for the logged-in user.
//  * @returns {Promise<AxiosResponse<Array<ChatResponse>>>}
//  */
export const getChats = () => api.get('/api/chats');

// /**
//  * Searches chats for the logged-in user by title.
//  * @param {string} query The search query string.
//  * @returns {Promise<AxiosResponse<Array<ChatResponse>>>}
//  */
// export const searchChats = (query) => api.get(`/api/chats/search?q=${encodeURIComponent(query)}`);

// /**
//  * Creates a new chat.
//  * @param {object} chatData - An object containing the chat title (e.g., { title: "New Chat" }).
//  * @returns {Promise<AxiosResponse<ChatResponse>>}
//  */
export const createChat = (chatData) => api.post('/api/chats', chatData);

// /**
//  * Fetches a specific chat by ID for the logged-in user.
//  * @param {string} chatId The ID of the chat.
//  * @returns {Promise<AxiosResponse<ChatResponse>>}
//  */
export const getChat = (chatId) => api.get(`/api/chats/${chatId}`);

// /**
//  * Deletes a specific chat and its associated messages for the logged-in user.
//  * @param {string} chatId The ID of the chat to delete.
//  * @returns {Promise<AxiosResponse<{ success: boolean, message: string }>>}
//  */
export const deleteChat = (chatId) => api.delete(`/api/chats/${chatId}`);

// /**
//  * Fetches all messages for a specific chat for the logged-in user.
//  * @param {string} chatId The ID of the chat.
//  * @returns {Promise<AxiosResponse<Array<MessageResponse>>>}
//  */
export const getMessages = (chatId) => api.get(`/api/chats/${chatId}/messages/stream`);


// /**
//  * Sends a new message to a specific chat.
//  * @param {string} chatId The ID of the chat to send the message to.
//  * @param {object} messageData - An object containing the message content (e.g., { content: "Hello!" }).
// * @param {function} onMessagePart The callback function to handle incoming data parts. */
// // export const sendMessage = (chatId, messageData) => api.post(`/api/chats/${chatId}/messages`, messageData);
export const streamMessage = async (chatId, messageData, onMessagePart) => {
  try {
    const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/chats/${chatId}/messages/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('jwt_token')}`,
      },
      body: JSON.stringify(messageData),
    });

    if (!response.ok || !response.body) {
      const errorData = await response.json().catch(() => ({ detail: 'Streaming failed with status ' + response.status }));
      throw new Error(errorData.detail);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep any incomplete line for the next chunk

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const jsonData = line.substring(6).trim();
            if (jsonData) {
              // This is the key part: It parses the JSON...
              const messagePart = JSON.parse(jsonData);
              // ...and passes the clean object to your component's callback.
              onMessagePart(messagePart); 
            }
          } catch (e) {
            console.error('Failed to parse SSE data chunk:', line, e);
          }
        }
      }
    }
  } catch (error) {
     console.error("Streaming connection failed:", error);
     throw error;
  }
};

export const countTranslations = () => api.get('/api/user/translations/count');

// export const exportTableToExcel = async (tableData) => {
//     const token = localStorage.getItem('jwt_token');
//     const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/export/chat-table`, {
//         method: 'POST',
//         headers: {
//             'Content-Type': 'application/json',
//             'Authorization': `Bearer ${token}`,
//         },
//         body: JSON.stringify(tableData),
//     });

//     if (!response.ok) {
//         throw new Error('Failed to export data');
//     }

//     // Handle the file download
//     const blob = await response.blob();
//     const url = window.URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = 'exported_data.xlsx';
//     document.body.appendChild(a);
//     a.click();
//     a.remove();
//     window.URL.revokeObjectURL(url);
// };

export const logoutUser = async () => {
  try {
    await api.post('/api/logout'); // Optional: Call backend if you added the endpoint
  } catch (error) {
    console.warn('Logout API call failed:', error); // Silent fail, as client-side is primary
  } finally {
    localStorage.removeItem('jwt_token'); // Clear the token
  }
};

export const getProfile = () => api.get('/api/user/profile');

export const uploadProfilePicture = (file) => {
  const formData = new FormData();
  formData.append('file', file);

  // Use the 'api' instance to automatically include the auth token
  // and override the Content-Type header for file uploads.
  return api.post('/api/user/profile/picture', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

// export const uploadChatFile = (chatId,file)=>{
//   const formData = new FormData();
//   formData.append('file',file);

//   return api.post(`api/chats/${chatId}/upload`,formData,{
//     headers:{
//       'Content-Type':'multipart/form-data',
//     },
//   });
// };

// export const getGeneratedImage = ()=> api.get('/api/user/generated-images');
export const countGeneratedImages = ()=> api.get('/api/user/generated-images/count')
// export const sendVerificationEmail = (email) => api.post('/api/send-verification-email', { email });
// export const verifyEmail = (token) => api.get(`/api/verify-email?token=${(token)}`);
export const changePassword = (passwordData)=> api.post('/api/user/change-password',passwordData);


// // export const UploadFiles = (files) => {
// //   const formData = new FormData();
// //   files.forEach((file, i) => {
// //     formData.append(`file_${i}`, file);
// //   });

// //   return api.post("/api/upload-files/generate-quiz", formData, {
// //     headers: { "Content-Type": "multipart/form-data" },
// //   });
// // };
// // In api.js, add the new function
export const ingestText = (text) => {
    // This now correctly calls the new /api/ingest-text endpoint.
    // The default Content-Type is 'application/json', which is what we want.
    return api.post("/api/ingest-text", { text_content: text });
};

export const ingestFile = (file,quiz_id) => {
    const formData = new FormData();
    formData.append('file', file);
    // This now correctly calls the new /api/ingest-file endpoint.
    return api.post(`/api/quizzes/${quiz_id}/upload-source`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
    });
};
export const getIngestedFiles = (quiz_id) => {
    return api.get(`/api/quiz/${quiz_id}/source-document`);
}

// export const GenerateQuiz = (payload) => {
//     return api.post("/api/generate-quiz", payload);
// };

export const getQuizById = (quizId) => api.get(`/api/quiz/${quizId}`);


// export const addQuizMetadata = (quizId, metadata) => {
//     return api.post(`/api/quiz/${quizId}/metadata`, metadata);
export const createDraftQuiz = (quizName) => {
    // This now correctly calls the new draft endpoint.
    return api.post("/api/quizzes/draft", { quizName });
  };
  
  export const getUserQuizzes = () => {
    return api.get('/api/user/quizzes');
  };
//   const dataURLtoBlob = (dataurl) => {
//       let arr = dataurl.split(','), 
//           mime = arr[0].match(/:(.*?);/)[1],
//           bstr = atob(arr[1]), 
//           n = bstr.length, 
//           u8arr = new Uint8Array(n);
//       while(n--){
//           u8arr[n] = bstr.charCodeAt(n);
//       }
//       return new Blob([u8arr], {type:mime});
//   }

export const generateQuizContent = (quizId, payload, signatureDataUrl, logoFile) => {
    const formData = new FormData();

    // 1. Append the JSON payload as a string to the 'payload_str' field
    //    This is crucial to match the backend's `payload_str: str = Form(...)`
    formData.append('payload_str', JSON.stringify(payload));

    // 2. Append the signature file if it exists
    if (signatureDataUrl) {
        // **FIX:** Check if signatureDataUrl is an object with a 'base64' property.
        // If it is, use that property. Otherwise, assume it's already the data URL string.
        const dataUrlString = typeof signatureDataUrl === 'object' && signatureDataUrl.base64 
            ? signatureDataUrl.base64 
            : signatureDataUrl;

        // Now, dataUrlString is guaranteed to be the string that dataURLtoBlob expects.
        const signatureBlob = dataURLtoBlob(dataUrlString);
        formData.append('signature_file', signatureBlob, 'signature.png');
    }

    // 3. Append the logo file if it exists
    if (logoFile) {
        formData.append('logo_file', logoFile);
    }

    // 4. Make the request. The browser will automatically set the
    //    'Content-Type': 'multipart/form-data' header with the correct boundary.
    //    DO NOT set this header manually with Axios.
    return api.post(`/api/quizzes/${quizId}/generate`, formData);
};
export const submitQuiz = (quizId, payload) => {
    return api.post(`/api/quiz/${quizId}/submit`, payload);
};

// /**
//  * Fetches the analytics data for a specific quiz (for the creator).
//  * @param {string} quizId The ID of the quiz.
//  * @returns {Promise<AxiosResponse>}
//  */
export const getQuizAnalytics = (quizId) => {
    return api.get(`/api/quiz/${quizId}/analytics`);
};

// /**
//  * Fetches a detailed report for a single quiz attempt (for the taker).
//  * @param {string} attemptId The ID of the quiz attempt.
//  * @returns {Promise<AxiosResponse>}
//  */
export const getQuizAttemptReport = (attemptId) => {
    return api.get(`/api/quiz/attempt/${attemptId}`);
};

export const deleteQuiz = (quizId) => {
    return api.delete(`/api/quiz/${quizId}`);
};

export const checkMyQuizAttempt = (quizId) => {
    return api.get(`/api/quiz/${quizId}/my-attempt`);
};

// export const getDashboardQuizStats = () => {
//     return api.get('/api/dashboard/quiz-stats');
// }; 

export const participatedQuiz = ()=>{
  return api.get('/api/user/quizzes/participated');
}

export const exportQuiz = async (quizId, format, fileName = 'quiz') => {
  try {
    const response = await api.get(`/api/quiz/${quizId}/export`, {
      params: { format },
      responseType: 'blob', // This is crucial to receive the file as a blob
    });

    // Create a temporary URL for the file blob
    const url = window.URL.createObjectURL(new Blob([response.data]));

    // Create a temporary link element to programmatically click
    const link = document.createElement('a');
    link.href = url;

    // Determine the correct file extension based on the format
    const fileExtension = format === 'pdf' ? 'pdf' : 'xlsx';
    link.setAttribute('download', `${fileName}.${fileExtension}`);

    // Append to the document, trigger the click, and then remove the link
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up by revoking the object URL
    window.URL.revokeObjectURL(url);

  } catch (error) {
    console.error(`Failed to download quiz as ${format}:`, error);
    // You can add user-facing error handling here (e.g., show a toast notification)
    throw error;
  }
};

export const editQuiz = async (payload,quizId) =>{
  return api.patch(`/api/quiz/${quizId}/edit`,payload);
}


export const downloadCertificate = async (attemptId) => {
    // This POST request now has no body, but it triggers the backend process.
    // The backend already knows where the signature and logo are.
    const response = await api.post(`/api/quiz/attempt/${attemptId}/certificate`, {}, {
        responseType: 'blob', // Crucial for receiving a file
    });

    return response.data; // This will be the PDF blob
};

// export const verifyCertificate = (attemptId) => {
//     return api.get(`/api/verify-certificate/${attemptId}`);
// }


// /**
//  * Updates the FCM token for the currently logged-in user.
//  * The auth token is added automatically by the axios interceptor.
//  * @param {string} fcmToken The Firebase Cloud Messaging token.
//  * @returns {Promise<AxiosResponse<{message: string}>>}
//  */
// export const updateFCMToken = (fcmToken) =>
//   api.post('/api/user/update-fcm-token', { firebase_token: fcmToken });

// /**
//  * Sends a notification from the admin panel.
//  * @param {FormData} formData The form data containing title, description, emails, and an optional image.
//  * @returns {Promise<AxiosResponse>}
//  */
// export const sendAdminNotification = (formData) =>
//   api.post('/api/superadmin/send-notification',formData,{
//     headers:{
//       'Content-Type':'multipart/form-data',
//     },
//   });

//   export const readNotification = (notifId)=> api.patch(`/api/user/notifications/${notifId}/read`);

//   export const selectAllUsers = () => api.get('/api/superadmin/users/all');
  

// //admin api's

export const getSuperAdminDashboardStats = () => api.get('/api/superadmin/dashboard-stats');
export const getAllUsersForAdmin = () => api.get('/api/superadmin/users');

// Updates any user details (Name, Email, Phone, Status)
export const updateUserByAdmin = (userId, dataToUpdate) => {
  return api.patch(`/api/superadmin/users/${userId}`, dataToUpdate);
};

export const resetUserPasswordByAdmin = (userId, newPassword) => {
  return api.patch(`/api/superadmin/users/${userId}/reset-password`, { 
    new_password: newPassword 
  });
};

// export const updateUserFCMToken = async (fcmToken) => {
//   try {
//     const response = await api.post('/api/user/update-fcm-token', {
//       firebase_token: fcmToken,
//     });
//     return response.data;
//   } catch (error) {
//     console.error("Error updating FCM token:", error.response?.data || error.message);
//     throw error;
//   }
// };



// export const getNotifications = () => api.get('/api/user/notifications');
// export const deleteNotification = (notificationId) => api.delete(`/api/user/notifications/${notificationId}`);

// export const deleteAllNotifications = ()=> api.delete('/api/user/notifications/all');

// // ⬇️ Upload PDF file
// export const uploadPresentation = async (file) => {
//   const formData = new FormData();
//   formData.append("file", file);

//   const response = await api.post("/api/presentations/upload", formData, {
//     headers: { "Content-Type": "multipart/form-data" },
//   });

//   return response.data; // { presentation_id: ... }
// };

// // ⬇️ Generate presentation
// export const generatePresentation = async (presentationId, prompt,template_id,num_slides) => {
//   const response = await api.post(
//     `/api/presentations/${presentationId}/generate`,
//     { prompt,template_id,num_slides },
//   );
//   return response.data; // { download_url: ... }
// };

// export const enhanceText = (prompt, enhancement_type, context) =>
//   api.post('/api/enhance-text', { prompt, enhancement_type, context });


// translation api
const handleFileDownload = async (url, filename) => {
  try {
    // 1. Fetch the file data from the cross-origin signed URL
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch file: ${response.statusText}`);
    }
    
    // 2. Convert the response into a Blob
    const blob = await response.blob();
    
    // 3. Create a same-origin blob URL
    const blobUrl = window.URL.createObjectURL(blob);
    
    // 4. Use the <a> tag trick with the blob URL
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename || 'translation');
    document.body.appendChild(link);
    link.click();
    
    // 5. Clean up
    document.body.removeChild(link);
    
  
  } catch (error) {
    console.error("Download failed:", error);
    // You can add a toast.error here if you like
    // toast.error("Download failed. Please try again.");
  }
};
// We also export this helper
export { handleFileDownload };

export const uploadForTranslation = (file) => {
  const formData = new FormData();
  formData.append('file', file);

  // Use the 'api' instance to automatically include the auth token
  return api.post('/api/translate/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

/**
 * [NEW] Manages the entire WebSocket translation workflow.
 * This function creates, manages, and returns the WebSocket object.
 * * @param {object} jobPayload - The translation job details.
 * - {string} type - 'start_text_translation' or 'start_file_translation'
 * - {string[]} target_languages - Array of language names (e.g., ["Spanish"])
 * - {string} output_format - e.g., "pdf"
 * - {string} [content] - The text to translate (if type is text)
 * - {string} [gcs_path] - The file path (if type is file)
 * - {string} [content_type] - The file mime type (if type is file)
 * * @param {object} callbacks - An object of callback functions to handle events.
 * - {function} onStatus - (message: string) => void
 * - {function} onProgress - (value: number, message: string) => void
 * - {function} onDownloadReady - (url: string, filename: string) => void
 * - {function} onError - (message: string) => void
 * - {function} onClose - () => void
 * * @returns {WebSocket} The managed WebSocket instance.
 */
export const startTranslationStream = (jobPayload, callbacks) => {
  const token = localStorage.getItem('jwt_token');
  if (!token) {
    callbacks.onError("Authentication token not found.");
    return null;
  }

  // Construct the WebSocket URL with the token
  const wsBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/^http/, 'ws');
  const wsUrl = `${wsBaseUrl}/ws/translate?token=${token}`;

  const ws = new WebSocket(wsUrl);

  // --- 1. WebSocket OPEN Handler ---
  // When the connection opens, send the job payload
  ws.onopen = () => {
    callbacks.onStatus("Connection open. Starting translation job...");
    ws.send(JSON.stringify(jobPayload));
  };

  // --- 2. WebSocket MESSAGE Handler ---
  // This is where we receive progress updates
  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);

      switch (data.type) {
        case "status":
          callbacks.onStatus(data.message);
          break;
        case "progress":
          callbacks.onProgress(data.value, data.message || "Translating...");
          break;
        case "download_ready":
          callbacks.onDownloadReady(data.url, data.filename);
          ws.close(); // Job is done, close the socket
          break;
        case "error":
          callbacks.onError(data.message || "An unknown error occurred.");
          ws.close(); // Job failed, close the socket
          break;
        default:
          console.warn("Unknown WebSocket message type:", data.type);
      }
    } catch (err) {
      console.error("Failed to parse WebSocket message:", event.data, err);
      callbacks.onError("Received an invalid message from the server.");
    }
  };

  // --- 3. WebSocket ERROR Handler ---
  ws.onerror = (err) => {
    console.error("WebSocket Error:", err);
    callbacks.onError("Connection failed. Please try again.");
  };

  // --- 4. WebSocket CLOSE Handler ---
  ws.onclose = () => {
    callbacks.onClose();
  };

  // Return the WebSocket object so the component can store it
  return ws;
};

// real time translation api
export const startRealTimeTextStream = (sourceText, sourceLang, targetLang, callbacks) => {
    const token = localStorage.getItem('jwt_token');
    if (!token) {
      callbacks.onError("Authentication token not found.");
      return null;
    }
  
    // 1. Setup URL
    const wsBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/^http/, 'ws');
    const wsUrl = `${wsBaseUrl}/ws/translate?token=${token}`;
    const ws = new WebSocket(wsUrl);
  
    // 2. Open: Send the specific 'realtime_text' payload
    ws.onopen = () => {
      const payload = {
        type: "realtime_text", // Matches backend condition
        content: sourceText,
        source_language: sourceLang,
        target_languages: Array.isArray(targetLang) ? targetLang : [targetLang]
      };
      ws.send(JSON.stringify(payload));
    };
  
    // 3. Message: Handle chunks
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
  
        if (data.type === 'text_chunk') {
           // Pass the whole data object (contains index, text, lang)
           callbacks.onChunk(data); 
        } 
        else if (data.type === 'complete') {
           if(callbacks.onComplete) callbacks.onComplete();
           ws.close();
        } 
        else if (data.type === 'error') {
           callbacks.onError(data.message || "Translation error");
           ws.close();
        }
        else if (data.type === 'status') {
           callbacks.onStatus && callbacks.onStatus(data);
        
          // Optional: You can handle status updates like "Detected language: Hindi" here if you want
            console.log("Status:", data.message);
        }
      } catch (err) {
        console.error("WS Parse Error:", err);
        callbacks.onError("Invalid server response");
      }
    };
  
    ws.onerror = (err) => {
      console.error("WebSocket Error:", err);
      callbacks.onError("Connection failed");
    };
  
    ws.onclose = () => {
      if(callbacks.onClose) callbacks.onClose();
    };
  
    return ws;
  };

export const startGrammarStream = (callbacks = {}) => {
  const token = localStorage.getItem('jwt_token');
  if (!token) {
    callbacks.onError?.("Authentication token not found.");
    return null;
  }

  const wsBaseUrl = import.meta.env.VITE_API_BASE_URL.replace(/^http/, 'ws');
  const wsUrl = `${wsBaseUrl}/ws/grammar?token=${token}`;
  const ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    callbacks.onOpen?.(ws);
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      console.log("Grammar WebSocket Message:", data);
      callbacks.onMessage?.(data);
    } catch (err) {
      console.error("Failed to parse grammar WebSocket message:", event.data, err);
      callbacks.onError?.("Received an invalid grammar update from the server.");
    }
  };

  ws.onerror = (err) => {
    console.error("Grammar WebSocket Error:", err);
    callbacks.onError?.("Grammar connection failed. Please try again.");
  };

  ws.onclose = () => {
    callbacks.onClose?.();
  };

  return ws;
};
/**
 * Sends raw text to be translated and returns a file.
 * @param {object} payload - { content: string, target_languages: string[], output_format: string }
 * @returns {Promise<void>}
 */
// export const translateText = async (payload) => {
//   try {
//     const response = await api.post('/api/translate/text', payload, {
//       responseType: 'blob', // This is crucial for file downloads
//     });
//     handleFileDownload(response);
//   } catch (error) {
//     console.error("Text translation failed:", error);
//     // Re-throw the error so the component can catch it
//     throw error;
//   }
// };

// /**
//  * Sends a file to be translated and returns a file.
//  * @param {FormData} formData - FormData object containing 'file', 'target_languages', and 'output_format'
//  * @returns {Promise<void>}
//  */
// export const translateFile = async (formData) => {
//   try {
//     // Pass the FormData directly to api.post
//     // DO NOT manually set the Content-Type header here
//     const response = await api.post('/api/translate/file', formData, {
//       // headers: {  // <-- REMOVE/COMMENT OUT THIS BLOCK
//       //   'Content-Type': 'multipart/form-data',
//       // },          // <-- REMOVE/COMMENT OUT THIS BLOCK
//       responseType: 'blob', // Keep this: Crucial for file downloads
//     });
//     // Assuming handleFileDownload correctly processes the blob response
//     handleFileDownload(response);
//   } catch (error) {
//     console.error("File translation failed:", error);
//     // Re-throw the error so the component can catch it
//     throw error;
//   }
// }



export const checkPlagiarism = async (text) => {
  return api.post("/api/grammar/plagiarism-check", { text });
};

export const checkAiContent = async (text) => {
  return api.post("api/grammar/ai-detection",{text});
}

export const gcupload = async (payload)=>{
  return api.post("/api/grammar-documents", payload);
}

export const docListing = ()=>{
  return api.get("/api/grammar-documents");
}

export const saveDoc = ({doc_id, content , grammar_state,grammar_suggestions}) => {
  return api.put(`/api/grammar-documents/${doc_id}`, { content: content , grammar_state: grammar_state, grammar_suggestions: grammar_suggestions });
}

export const getDoc = (doc_id) => {
  return api.get(`/api/grammar-documents/${doc_id}`);
}

export const delDoc = (doc_id) => {
  return api.delete(`/api/documents/${doc_id}`);
}


export const sendBlogData = (blogData) => {
return api.post(`/api/blogs/audiobooks`, blogData);
}

export const playBlogAudio = (blog_id)=>{
  return api.get(`/api/blogs/audiobooks/${blog_id}`);
}

export default api;


