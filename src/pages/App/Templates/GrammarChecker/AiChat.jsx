import { MessageSquareCode, Trash ,ArrowUp} from "lucide-react";
import { Textarea } from "../../../../components";



function AiChat(){
    return(
    <div>
        <button className="fixed top-20 right-25 text-red-500"><Trash /></button>

        <div className="flex flex-col h-150 mt-10 justify-between">
           <div className="space-y-3">
    <MessageSquareCode color="#F75384"/>
    <p className="text-xl font-bold">AI Chat</p>
    </div>

    <p className="font-semibold text-base">Hi User, I Can help you create the best version of your writing.</p>
    
     <div className=" px-4 py-4">
              <div className="flex max-w-4xl mx-auto items-center justify-center relative">
                <textarea
                //   value={input}
                //   disabled={isTyping}
                //   onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about transactions, trends, users..."
                  className="w-full resize-none rounded-lg h-30  border border-[#F75384] px-4 py-4 focus:outline-none focus:ring-1 focus:ring-[#F75384]"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                />
                <button
                  aria-label="send message"
                //   onClick={sendMessage}
                  className="h-8 w-8 rounded-md text-white bg-[#F75384] absolute right-2 bottom-2 flex flex-col justify-center items-center"
                >
                 <ArrowUp />
                </button>
              </div>
            
            </div>

        </div>
    </div>
    )
}

export default AiChat;