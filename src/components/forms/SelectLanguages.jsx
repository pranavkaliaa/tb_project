import languages from "@/store/language";
import Select from 'react-select'
import makeAnimated from 'react-select/animated';
import { useState, useEffect } from "react";

const animatedComponents = makeAnimated();




function SelectLanguages({language,onLanguageChange}){
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 450);

     const options  = languages.map((lang) => ({
        value: lang.name,
        label: lang.name,
      }));

useEffect(() => {
  const handleResize = () => {
    setIsMobile(window.innerWidth <= 450);
  };

  window.addEventListener("resize", handleResize);
  return () => window.removeEventListener("resize", handleResize);
}, []);
 

    const customStyles = {

        control: (base, state) => ({
    ...base,
    backgroundColor: "#4A246880",   // 🔥 input box background,  // focus / normal border
    color: "white",
     zIndex: '999' ,
     }),

     menuPortal: (base) => ({ 
    ...base, 
    zIndex: 9999 ,
  
  }),
  menu: (base) => ({
    ...base,
    zIndex: 9999
  }),
  menuList: (base) => ({
    ...base,
    display: "grid",
   gridTemplateColumns: isMobile ? "1fr" : "repeat(4, 1fr)",
  textAlign: isMobile ? "left" : "center", // 4 columns
    gap: "8px",
    padding: "10px",
     gridTemplateRows: "repeat(10, 1fr)",
maxHeight: "400px",
 backgroundColor:"#6A4262",
      border: "1px solid #F75384",
  }),

  option: (base,state) => ({
    ...base,
    padding: "10px",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    border: "2px solid #F75384",
    borderRadius: "6px",
    cursor: "pointer",
    zIndex:'999',
    backgroundColor: state.isFocused
    ? "#6A4262"   // 👉 hover color
    : "#321236",
    color:"white"
  }),
  singleValue: (base) => ({
    ...base,
    color: "white", // 🔥 selected value text
    
}),
input: (base) => ({
    ...base,
    color: "white",      // text while typing
    opacity: 0.7, 
    zIndex:'999',
  }),
};
    return(
  <div className="relative  py-5 xs:py-7 w-full h-full lg:basis-3/4 border-b lg:border-b-0  border-slate-200 dark:border-slate-800 overflow:auto">
                             <div className="absolute w-full h-full bg-[#6A4262] "></div>
                                    <div className=" flex flex-col gap-2 ">
                                        
                                        <Select
                                        
                                            id="selectlanguages"
                                            closeMenuOnSelect={true}
                                            components={animatedComponents}
                                            options={options} // Uses the updated 'options' map
                                            value={language?.value}
                                            onChange={onLanguageChange}
                                            placeholder="Select Languages"
                                           styles={customStyles}
                                             menuPortalTarget={document.body}
                                            menuPosition="fixed"
                                            autoFocus={true} 
       menuIsOpen={true} 
                                        />
                                    </div>
                                </div>
    )
}

export default SelectLanguages;