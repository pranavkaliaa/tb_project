import { RefreshCw,TextWrap,ArrowUp } from "lucide-react";


function Paraphraser(){
    return(
      <div>
        <button className="fixed top-20 right-25 text-slate-600"><RefreshCw /> </button>


                <div className="flex flex-col h-156  mt-10 justify-between">
                   <div className="space-y-3">
            <TextWrap color="#F75384"/>
            <p className="text-xl font-bold">Paraphraser</p>
            </div>
        
            <p className="font-normal text-base">Your instructional document is clear and direct, but the tone
                is somewhat dry and could be more enagaging.
            </p>
            <div className="space-y-3">
                <p className="text-sm text-gray-500">Change Writing style</p>
                <button className="px-2 hover:bg-gray-100 py-2 w-full text-start rounded-md border ">Humanize</button>
                  <button className="px-2 hover:bg-gray-100 py-2 w-full text-start rounded-md border ">Academic</button>
                    <button className="px-2 hover:bg-gray-100 py-2 w-full text-start rounded-md border ">Professional</button>
                      <button className="px-2 hover:bg-gray-100 py-2 w-full text-start rounded-md border ">Streamlined</button>
                        <button className="px-2 hover:bg-gray-100 py-2 w-full text-start rounded-md border ">Creative</button>
                          <button className="px-2 hover:bg-gray-100 py-2 w-full text-start rounded-md border ">Simple</button>
            </div>

            <div className=" px-4 py-4">
                          <div className="flex max-w-4xl mx-auto items-center justify-center relative">
                            <textarea
                            //   value={input}
                            //   disabled={isTyping}
                            //   onChange={(e) => setInput(e.target.value)}
                              placeholder="Ask about transactions, trends, users..."
                              className="w-full resize-none rounded-lg h-16  border border-[#F75384] px-4 py-4 focus:outline-none focus:ring-1 focus:ring-[#F75384]"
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


export default Paraphraser;