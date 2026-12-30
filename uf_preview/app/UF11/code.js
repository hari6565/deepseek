export let ddd=`
 
function PagePreviewEmpV1({ onReady }: { onReady?: () => void } = {}) {
  const { isDark, isHighContrast, bgStyle, textStyle } : { isDark: boolean; isHighContrast: boolean; bgStyle: string; textStyle: string } = useTheme();
  const screenName:string = "";
  const [ encAppFalg,setEncAppFalg]= React.useState<boolean>(false);
  const [refetch, setRefetch] = React.useState<boolean>(false);
  const [memoryVariables, setMemoryVariables] = React.useState<Record<string, string>>({});
  const [lockedData, setLockedData] = React.useState<Record<string, any>>({});
  const [tableData, setTableData] = React.useState<Record<string, any>>([]);
  const [accessProfile, setAccessProfile] = React.useState<any>([]);
  const [ eventEmitterData,setEventEmitterData]= React.useState<any[] | null>(null);
  const [emp_v1Props, setemp_v1Props] = React.useState<any>(null);
  const [initialLoad, setInitialLoad] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const securityData : SecurityData = {};
  const code : string = "";
  const routes : AppRouterInstance = useRouter();
  const toast : Function = useInfoMsg();
  const [primaryTableData, setPrimaryTableData] = useState<PrimaryTableData>({primaryKey:"",value:"",compName:""});
  const [checkToAdd, setCheckToAdd] = useState<Record<string, any>>({});
  const encryptionFlagPage: boolean = false|| encAppFalg.flag;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encAppFalg.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encAppFalg.method;
  let encryptionFlagPageData : EncryptionFlagPageData ={
    "flag":encryptionFlagPage,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  }
  const [checkheadergroup,setCheckheadergroup,]=useState<boolean>(false);
  const [checkkpigroup,setCheckkpigroup,]=useState<boolean>(false);
  const [checkchartsgroup,setCheckchartsgroup,]=useState<boolean>(false);
  const [checkcoursestable,setCheckcoursestable,]=useState<boolean>(false);
  const [checkactivitygroup,setCheckactivitygroup,]=useState<boolean>(false);
  const [checkquickactions,setCheckquickactions,]=useState<boolean>(false);
  const [headergroup08b83, setheadergroup08b83] = React.useState<any>({});
  const [kpigroup83653, setkpigroup83653] = React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401] = React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2] = React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e] = React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f] = React.useState<any>({});
  const [paginationDetails, setpaginationDetails] = useState<Record<string, any>>({});
  const [paginationData,setPaginationData]=useState<PaginationData>({count:10,page:1})
    const prevRefreshRef = useRef<any>({
    });

    const logout = (token: string) => {
      localStorage.clear();
    };

  async function securityCheck(): Promise<void> {
  }
  const handleClick = (): void => {
    routes.push("/");
  }

  const handleOnload = (): void => {
  }
  const parentRef:any = useRef(null);
  return (
    <>
     <div className={clsx("",
        "w-full",
        isDark ? 'text-white' : 'text-black',
        isProcessing && "pointer-events-none select-none"
      )}
      ref={parentRef}
     style={{
        gridColumn: '',
        gridRow: '',
        gridAutoRows: '4px',
        columnGap: '0px',
        rowGap: '0px',
        display: "grid",
        gridTemplateColumns: 'repeat(24, 1fr)',
        gridTemplateRows: '',
        height: '',
        overflow: '',
        backgroundColor:bgStyle,
        backgroundImage:'',
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: '',
        color: textStyle,
        //minHeight: '100vh',
        ...(isHighContrast && {
          fontWeight: '500',
          borderWidth: '2px'
      })
      }}>
      {isProcessing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="flex items-center gap-3 rounded-xl bg-neutral-900/80 px-6 py-4 text-sm text-white shadow-lg backdrop-blur">
            {/* Spinner */}
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />

            {/* Text */}
            <span className="font-medium tracking-wide">
              Processing, please wait…
            </span>
          </div>
        </div>
      )}
      {<Groupheadergroup 
          lockedData={lockedData} 
          setLockedData={setLockedData} 
          primaryTableData={primaryTableData}
          tableData={tableData}
          setTableData={setTableData}
          setPrimaryTableData={setPrimaryTableData}
          checkToAdd={checkToAdd} 
          setCheckToAdd={setCheckToAdd}  
          refetch={refetch}
          setRefetch={setRefetch}
          encryptionFlagPageData={encryptionFlagPageData}
          paginationDetails={paginationDetails}
          setIsProcessing={setIsProcessing}        />}
      {<Groupkpigroup 
          lockedData={lockedData} 
          setLockedData={setLockedData} 
          primaryTableData={primaryTableData}
          tableData={tableData}
          setTableData={setTableData}
          setPrimaryTableData={setPrimaryTableData}
          checkToAdd={checkToAdd} 
          setCheckToAdd={setCheckToAdd}  
          refetch={refetch}
          setRefetch={setRefetch}
          encryptionFlagPageData={encryptionFlagPageData}
          paginationDetails={paginationDetails}
          setIsProcessing={setIsProcessing}        />}
      {<Groupchartsgroup 
          lockedData={lockedData} 
          setLockedData={setLockedData} 
          primaryTableData={primaryTableData}
          tableData={tableData}
          setTableData={setTableData}
          setPrimaryTableData={setPrimaryTableData}
          checkToAdd={checkToAdd} 
          setCheckToAdd={setCheckToAdd}  
          refetch={refetch}
          setRefetch={setRefetch}
          encryptionFlagPageData={encryptionFlagPageData}
          paginationDetails={paginationDetails}
          setIsProcessing={setIsProcessing}        />}
      {<Groupcoursestable 
          lockedData={lockedData} 
          setLockedData={setLockedData} 
          primaryTableData={primaryTableData}
          tableData={tableData}
          setTableData={setTableData}
          setPrimaryTableData={setPrimaryTableData}
          checkToAdd={checkToAdd} 
          setCheckToAdd={setCheckToAdd}  
          refetch={refetch}
          setRefetch={setRefetch}
          encryptionFlagPageData={encryptionFlagPageData}
          paginationDetails={paginationDetails}
          setIsProcessing={setIsProcessing}        />}
      {<Groupactivitygroup 
          lockedData={lockedData} 
          setLockedData={setLockedData} 
          primaryTableData={primaryTableData}
          tableData={tableData}
          setTableData={setTableData}
          setPrimaryTableData={setPrimaryTableData}
          checkToAdd={checkToAdd} 
          setCheckToAdd={setCheckToAdd}  
          refetch={refetch}
          setRefetch={setRefetch}
          encryptionFlagPageData={encryptionFlagPageData}
          paginationDetails={paginationDetails}
          setIsProcessing={setIsProcessing}        />}
      {<Groupquickactions 
          lockedData={lockedData} 
          setLockedData={setLockedData} 
          primaryTableData={primaryTableData}
          tableData={tableData}
          setTableData={setTableData}
          setPrimaryTableData={setPrimaryTableData}
          checkToAdd={checkToAdd} 
          setCheckToAdd={setCheckToAdd}  
          refetch={refetch}
          setRefetch={setRefetch}
          encryptionFlagPageData={encryptionFlagPageData}
          paginationDetails={paginationDetails}
          setIsProcessing={setIsProcessing}        />}
      </div> 
    </>
  )
     








function Groupheadergroup({lockedData={},setLockedData,tableData=[],setTableData,primaryTableData={}, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,paginationDetails,encryptionFlagPageData, nodeData, setNodeData,isFormOpen=false}:any){
  const [refresh, setRefresh] = React.useState<any>(false);
  const [isSecurityHandled, setIsSecurityHandled] = useState(true);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [globalState, setGlobalState] = React.useState<any>({});
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const code:any = "";
  let groupIndex:any = 0;
  const ruleData:any={};
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let idx = "";
  let item = "";
  const { isDark, isHighContrast, bgStyle, textStyle } = useTheme();
  const encryptionFlagComp: boolean = encryptionFlagPageData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagPageData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagPageData?.method;
  let encryptionFlagCompData :any ={
    "flag":encryptionFlagComp,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  };
  const [showFlag, setShowFlag] = React.useState<string>("");
  const securityData:any={};
  const prevRefreshRef = useRef(false);
  const handleOnloadCalledRef = useRef(false);
  const securityCheckPromiseRef = useRef<Promise<any> | null>(null);
  const [allowedComponent,setAllowedComponent]=useState<any>("");
  const toast=useInfoMsg();
  const confirmMsgFlag: boolean = false;
  const [allCode,setAllCode]=useState<any>("");
  const routes = useRouter();
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [ButtonGoRuleData,setButtonGoRuleData]=useState<any>({});
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});   
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});   
  const [studentphoto2ba89, setstudentphoto2ba89]= React.useState<any>({});   
  const [studentphoto2ba89Props, setstudentphoto2ba89Props]= React.useState<any>({});   
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b]= React.useState<any>({});   
  const [dashboardtitlelabel8d18bProps, setdashboardtitlelabel8d18bProps]= React.useState<any>({});   
  const [welcomemessage5ef8b, setwelcomemessage5ef8b]= React.useState<any>({});   
  const [welcomemessage5ef8bProps, setwelcomemessage5ef8bProps]= React.useState<any>({});   
  const [searchcourseslabel0988b, setsearchcourseslabel0988b]= React.useState<any>({});   
  const [searchcourseslabel0988bProps, setsearchcourseslabel0988bProps]= React.useState<any>({});   
  const [notificationsa7802, setnotificationsa7802]= React.useState<any>({});   
  const [notificationsa7802Props, setnotificationsa7802Props]= React.useState<any>({});   
  const [searchcourses48881, setsearchcourses48881]= React.useState<any>({});   
  const [searchcourses48881Props, setsearchcourses48881Props]= React.useState<any>({});   
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});   
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});   
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});   
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});   
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});   
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});   
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});   
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});   
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});   
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});   
  //////////////
  const [open, setOpen] = React.useState(false);
    const {emp_v1, setemp_v1} = React.useState<any>({});   
  async function securityCheck() {

  }

  // Trigger value left over from a previous visit; it must not be re-applied on mount
  const stateEnableDisableTriggerRef = useRef(headergroup08b83Props?.enableDisableTrigger);

  // Clear any enable/disable state left over from a previous visit (e.g. tab switch)
  useEffect(() => {
    setheadergroup08b83Props((pre:any)=>({...pre, isDisabled:false, enableDisableTrigger:undefined}));
      // setstudentphoto2ba89((pre:any)=>({...pre,isDisabled:null}));
      // setdashboardtitlelabel8d18b((pre:any)=>({...pre,isDisabled:null}));
      // setwelcomemessage5ef8b((pre:any)=>({...pre,isDisabled:null}));
      // setsearchcourseslabel0988b((pre:any)=>({...pre,isDisabled:null}));
      // setnotificationsa7802((pre:any)=>({...pre,isDisabled:null}));
      // setsearchcourses48881((pre:any)=>({...pre,isDisabled:null}));
  }, []);

  //////////Disable/Enable controls based on Events
  useEffect(() => {
  // Skip when no enable or disable action has happened yet (keeps the security readOnly settings),
  // or when the trigger is the stale one from a previous visit (e.g. tab switch)
  const trigger = headergroup08b83Props?.enableDisableTrigger;
  if (trigger == null || trigger === stateEnableDisableTriggerRef.current) return;

  const disabled = headergroup08b83Props?.isDisabled === true;
      setstudentphoto2ba89((pre:any)=>({...pre,isDisabled:disabled}));
      setdashboardtitlelabel8d18b((pre:any)=>({...pre,isDisabled:disabled}));
      setwelcomemessage5ef8b((pre:any)=>({...pre,isDisabled:disabled}));
      setsearchcourseslabel0988b((pre:any)=>({...pre,isDisabled:disabled}));
      setnotificationsa7802((pre:any)=>({...pre,isDisabled:disabled}));
      setsearchcourses48881((pre:any)=>({...pre,isDisabled:disabled}));
},[headergroup08b83Props?.isDisabled, headergroup08b83Props?.enableDisableTrigger])

  async function subscreenCheck() {
  }


    const handleOnload=()=>{
  }
  const handleOnChange=async ()=>{

  }
  const handleOnClick= async (selectedItem:any, selectedIndex?: number)=>{

  }
  const headergroup08b83Ref = useRef<any>(null);
  const handleClearSearch = () => {
    headergroup08b83Ref.current?.setSearchParams();
    headergroup08b83Ref.current?.handleSearch({});
  };


  const renderBUttons=()=>{
    return (
      <></>
    )
  }
  return (
    <div 
      style={{          
        gridColumn: '1 / 25',
        gridRow: '1 / 72',
        display: 'grid',
        gridTemplateColumns: 'repeat(24, 1fr)',
        gridTemplateRows: 'repeat(auto-fill, minmax(4px, 1fr))',
        height: '100%',
        overflow: 'auto',
        gridAutoRows: '4px',
        columnGap: '0px',
        backgroundColor:'',
        backgroundImage:"url('')",
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: ''
      }}
      className={'flex flex-col overflow-auto rounded-md '}
       onClick={(e:any)=>{e.stopPropagation()
        handleOnClick({}, 0);
          setemp_v1((pre:any)=>({...pre,_selectedGroup_:"headergroup"}))
        }}
    >
        {<Avatarstudentphoto2ba89 /* 2ba89 */ encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Labeldashboardtitlelabel8d18b   /* 8d18b */ lockedData={lockedData} setLockedData={setLockedData}  checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
          {<Textwelcomemessage5ef8b   /* 5ef8b */ isDynamic={false } index={idx} item={item} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Labelsearchcourseslabel0988b   /* 0988b */ lockedData={lockedData} setLockedData={setLockedData}  checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Iconnotificationsa7802 /* a7802 */ encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing}  />}
        {<TextInputsearchcourses48881   /* 48881 */ lockedData={lockedData} setLockedData={setLockedData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
    </div>
 )
}

 



function Avatarstudentphoto2ba89 ({checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
 /////////////
  //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [studentphoto2ba89, setstudentphoto2ba89]= React.useState<any>({});
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b]= React.useState<any>({});
  const [welcomemessage5ef8b, setwelcomemessage5ef8b]= React.useState<any>({});
  const [searchcourseslabel0988b, setsearchcourseslabel0988b]= React.useState<any>({});
  const [notificationsa7802, setnotificationsa7802]= React.useState<any>({});
  const [searchcourses48881, setsearchcourses48881]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////
  const handleCode=async () => {
  }


  if (studentphoto2ba89?.isHidden) {
    return <></>
  } 

  return (
    <div style={{gridColumn: '2 / 6',gridRow: '6 / 24', gap:'', height: '100%', overflow: 'auto'}}>
      <Avatar
        className=""
        imageUrl={"https://tfstests3.toruslowcode.com"+"/torus/9.1/resources/icons/admin-svgrepo-com.svg"}
        view="outlined"
        theme="normal"
        contentAlign={"center"}
      />
  </div>
  )
}

 




function Labeldashboardtitlelabel8d18b({lockedData,setLockedData,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState, setGlobalState] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const [allCode,setAllCode]=useState<string>("");
  const toast:Function=useInfoMsg();
  const routes: AppRouterInstance = useRouter();
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [studentphoto2ba89, setstudentphoto2ba89]= React.useState<any>({});
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b]= React.useState<any>({});
  const [welcomemessage5ef8b, setwelcomemessage5ef8b]= React.useState<any>({});
  const [searchcourseslabel0988b, setsearchcourseslabel0988b]= React.useState<any>({});
  const [notificationsa7802, setnotificationsa7802]= React.useState<any>({});
  const [searchcourses48881, setsearchcourses48881]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////


const handleClick =async(e:any)=>{
}


  if (dashboardtitlelabel8d18b?.isHidden) {
    return <></>
  }  

  return (
    <div 
      style={{gridColumn: '7 / 24',gridRow: '6 / 14', gap:'', height: '100%', overflow: 'hidden'}} >
      <Label 
        className=""
        disabled= {dashboardtitlelabel8d18b?.isDisabled ? true : false}
        theme="normal"
        interactive={false}
      onClick = {handleClick}
      >
      Dashboard Title
      </Label>
    </div>
  )
}

 


function Textwelcomemessage5ef8b({encryptionFlagCompData,isDynamic,item,index,setIsProcessing}:any){
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const keyset:any=i18n.keyset("language");
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});  
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});  
  const [studentphoto2ba89, setstudentphoto2ba89]= React.useState<any>({});  
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b]= React.useState<any>({});  
  const [welcomemessage5ef8b, setwelcomemessage5ef8b]= React.useState<any>({});  
  const [searchcourseslabel0988b, setsearchcourseslabel0988b]= React.useState<any>({});  
  const [notificationsa7802, setnotificationsa7802]= React.useState<any>({});  
  const [searchcourses48881, setsearchcourses48881]= React.useState<any>({});  
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});  
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});  
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});  
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});  
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});  
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});  
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});  
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});  
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});  
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});  
  const [welcomemessage5ef8bProps, setwelcomemessage5ef8bProps] = React.useState<Record<string, any>>({});
  //////////////

  const handleMapperValue=async(filterProps?:any,filterFlag?:boolean)=>{
  }


  if (welcomemessage5ef8b?.isHidden) {
    return <></>
  }

return (
  <div className="" style={{gridColumn: '2 / 24',gridRow: '30 / 40', gap:'', height: '100%'}} >
<Text
  contentAlign={"center"}
  className=""
  variant="header-2"
  color="primary"
>
      {keyset("Welcome Message")}
</Text>
  </div>
  )
}

 




function Labelsearchcourseslabel0988b({lockedData,setLockedData,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState, setGlobalState] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const [allCode,setAllCode]=useState<string>("");
  const toast:Function=useInfoMsg();
  const routes: AppRouterInstance = useRouter();
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [studentphoto2ba89, setstudentphoto2ba89]= React.useState<any>({});
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b]= React.useState<any>({});
  const [welcomemessage5ef8b, setwelcomemessage5ef8b]= React.useState<any>({});
  const [searchcourseslabel0988b, setsearchcourseslabel0988b]= React.useState<any>({});
  const [notificationsa7802, setnotificationsa7802]= React.useState<any>({});
  const [searchcourses48881, setsearchcourses48881]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////


const handleClick =async(e:any)=>{
}


  if (searchcourseslabel0988b?.isHidden) {
    return <></>
  }  

  return (
    <div 
      style={{gridColumn: '2 / 19',gridRow: '46 / 54', gap:'', height: '100%', overflow: 'hidden'}} >
      <Label 
        className=""
        disabled= {searchcourseslabel0988b?.isDisabled ? true : false}
        theme="normal"
        interactive={false}
      onClick = {handleClick}
      >
      Search Courses
      </Label>
    </div>
  )
}

 



function Iconnotificationsa7802 ({encryptionFlagCompData,setIsProcessing}:any) {
  const [accessProfile, setAccessProfile] = useState<any>(null);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method
  /////////////
  //another screen
  const [headergroup08b83, setheadergroup08b83] = useState<any>(null);
  const [headergroup08b83Props, setheadergroup08b83Props] = useState<any>(null);
  const [studentphoto2ba89, setstudentphoto2ba89] = useState<any>(null);
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b] = useState<any>(null);
  const [welcomemessage5ef8b, setwelcomemessage5ef8b] = useState<any>(null);
  const [searchcourseslabel0988b, setsearchcourseslabel0988b] = useState<any>(null);
  const [notificationsa7802, setnotificationsa7802] = useState<any>(null);
  const [searchcourses48881, setsearchcourses48881] = useState<any>(null);
  const [kpigroup83653, setkpigroup83653] = useState<any>(null);
  const [kpigroup83653Props, setkpigroup83653Props] = useState<any>(null);
  const [chartsgroup13401, setchartsgroup13401] = useState<any>(null);
  const [chartsgroup13401Props, setchartsgroup13401Props] = useState<any>(null);
  const [coursestable836b2, setcoursestable836b2] = useState<any>(null);
  const [coursestable836b2Props, setcoursestable836b2Props] = useState<any>(null);
  const [activitygroup4601e, setactivitygroup4601e] = useState<any>(null);
  const [activitygroup4601eProps, setactivitygroup4601eProps] = useState<any>(null);
  const [quickactions78d4f, setquickactions78d4f] = useState<any>(null);
  const [quickactions78d4fProps, setquickactions78d4fProps] = useState<any>(null);
  //////////////
  const handleCode=async () => {
  }


  if (notificationsa7802?.isHidden) {
    return <></>
  }
return (
  <div 
    style={{gridColumn: '20 / 24',gridRow: '46 / 64', gap:'', height: '100%', overflow: 'auto'
 }} >
    <Icon 
      className=""
      data={"Md3dRotation"}
      contentAlign={"center"}
    />
  </div>
  )
}

 



///////////////
////////////

function TextInputsearchcourses48881({lockedData,setLockedData,checkToAdd,setCheckToAdd,refetch,setRefetch,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState, setGlobalState] = useState<any>({});
  const [validateRefetch, setValidateRefetch] = useState<boolean>(false);
  const [validate, setValidate] = useState<Record<string, any>>({});
  const [accessProfile, setAccessProfile] = useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = useState<any>({});
  const [refresh, setRefresh] = useState<boolean>(false);
  const [isRequredData,setIsRequredData]=useState<boolean>(false)
  const toast : Function = useInfoMsg()
  const keyset : Function = i18n.keyset("language");
  const [allCode,setAllCode]=useState<string>("");
  let schemaArray :string[] =[];
  const [dynamicStateandType,setDynamicStateandType]=useState<Record<string, any>>({name:'searchcourses',type:"text"})
  const routes: AppRouterInstance = useRouter()
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState<boolean>(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState<boolean>(false);
  const encryptionFlagCont: boolean = encryptionFlagCompData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData?.method;
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= useState<any>(null);
  const [headergroup08b83Props, setheadergroup08b83Props]= useState<any>(null);
  const [studentphoto2ba89, setstudentphoto2ba89]= useState<any>(null);
  const [dashboardtitlelabel8d18b, setdashboardtitlelabel8d18b]= useState<any>(null);
  const [welcomemessage5ef8b, setwelcomemessage5ef8b]= useState<any>(null);
  const [searchcourseslabel0988b, setsearchcourseslabel0988b]= useState<any>(null);
  const [notificationsa7802, setnotificationsa7802]= useState<any>(null);
  const [searchcourses48881, setsearchcourses48881]= useState<any>(null);
  const [kpigroup83653, setkpigroup83653]= useState<any>(null);
  const [kpigroup83653Props, setkpigroup83653Props]= useState<any>(null);
  const [chartsgroup13401, setchartsgroup13401]= useState<any>(null);
  const [chartsgroup13401Props, setchartsgroup13401Props]= useState<any>(null);
  const [coursestable836b2, setcoursestable836b2]= useState<any>(null);
  const [coursestable836b2Props, setcoursestable836b2Props]= useState<any>(null);
  const [activitygroup4601e, setactivitygroup4601e]= useState<any>(null);
  const [activitygroup4601eProps, setactivitygroup4601eProps]= useState<any>(null);
  const [quickactions78d4f, setquickactions78d4f]= useState<any>(null);
  const [quickactions78d4fProps, setquickactions78d4fProps]= useState<any>(null);
  

  // Validation  
    const [error, setError] = useState<string>('');
    function SourceIdFilter(eventProperty:any,matchingSequence?:string){
    let ans : any[] = [];
    let id : string = "";
    if(eventProperty.name=='saveHandler' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id]
    }
    if(eventProperty.name=='eventEmitter' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id]
    }
    for(let i=0;i<eventProperty?.children?.length;i++)
    {
      let temp:any=SourceIdFilter(eventProperty?.children[i],matchingSequence)
      if(temp.length)
      {
        ans.push(eventProperty?.children[i].id)
        id=id+"|"+eventProperty?.children[i].id
        ans.push(...temp)
      }
    }
    return ans
  }
  const handleChange = async(e: any) => {
  }
  const handleValidate=async (e?:any) => {
  }

  const handleBlur=async (e?:any) => {
  }
  const handleMapperValue=async()=>{
  }
  const headergroup08b83Ref = useRef<any>(headergroup08b83);
  useEffect(() => { headergroup08b83Ref.current = headergroup08b83; }, [headergroup08b83]);
  if (searchcourses48881?.isHidden) {
    return <></>
  }
  return (   
    <div  
      style={{gridColumn: '2 / 19',gridRow: '55 / 68', gap:'', height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column'}} >
      <div style={{ flex: 1, minHeight: 0 }}>
      <TextInput
        require={isRequredData}
        className=""
        label={keyset("Search Courses")}
        onChange= {handleChange}
        onBlur={handleBlur}
        itsHaveCurrency={false}
        type={dynamicStateandType.type}
        mask={false}
        value={headergroup08b83?.searchcourses||""}
         disabled= {searchcourses48881?.isDisabled ? true : false}
        pin='brick-brick'     
        placeholder='type here....'      
        view='normal'
        contentAlign={"left"}
      errorMessage={error}
        validationState={validate?.emp_v1?.searchcourses ? "invalid" : undefined}
      />
      </div>
    </div> 
  )
}

 








function Groupkpigroup({lockedData={},setLockedData,tableData=[],setTableData,primaryTableData={}, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,paginationDetails,encryptionFlagPageData, nodeData, setNodeData,isFormOpen=false}:any){
  const [refresh, setRefresh] = React.useState<any>(false);
  const [isSecurityHandled, setIsSecurityHandled] = useState(true);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [globalState, setGlobalState] = React.useState<any>({});
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const code:any = "";
  let groupIndex:any = 0;
  const ruleData:any={};
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let idx = "";
  let item = "";
  const { isDark, isHighContrast, bgStyle, textStyle } = useTheme();
  const encryptionFlagComp: boolean = encryptionFlagPageData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagPageData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagPageData?.method;
  let encryptionFlagCompData :any ={
    "flag":encryptionFlagComp,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  };
  const [showFlag, setShowFlag] = React.useState<string>("");
  const securityData:any={};
  const prevRefreshRef = useRef(false);
  const handleOnloadCalledRef = useRef(false);
  const securityCheckPromiseRef = useRef<Promise<any> | null>(null);
  const [allowedComponent,setAllowedComponent]=useState<any>("");
  const toast=useInfoMsg();
  const confirmMsgFlag: boolean = false;
  const [allCode,setAllCode]=useState<any>("");
  const routes = useRouter();
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [ButtonGoRuleData,setButtonGoRuleData]=useState<any>({});
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});   
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});   
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});   
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});   
  const [enrolledcoursescard3e55e, setenrolledcoursescard3e55e]= React.useState<any>({});   
  const [enrolledcoursescard3e55eProps, setenrolledcoursescard3e55eProps]= React.useState<any>({});   
  const [attendanceratecard175cc, setattendanceratecard175cc]= React.useState<any>({});   
  const [attendanceratecard175ccProps, setattendanceratecard175ccProps]= React.useState<any>({});   
  const [overallgpacard3e9f2, setoverallgpacard3e9f2]= React.useState<any>({});   
  const [overallgpacard3e9f2Props, setoverallgpacard3e9f2Props]= React.useState<any>({});   
  const [pendingassignmentscardfd7a7, setpendingassignmentscardfd7a7]= React.useState<any>({});   
  const [pendingassignmentscardfd7a7Props, setpendingassignmentscardfd7a7Props]= React.useState<any>({});   
  const [semesterprogressbfea0, setsemesterprogressbfea0]= React.useState<any>({});   
  const [semesterprogressbfea0Props, setsemesterprogressbfea0Props]= React.useState<any>({});   
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});   
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});   
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});   
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});   
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});   
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});   
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});   
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});   
  //////////////
  const [open, setOpen] = React.useState(false);
    const {emp_v1, setemp_v1} = React.useState<any>({});   
  async function securityCheck() {

  }

  // Trigger value left over from a previous visit; it must not be re-applied on mount
  const stateEnableDisableTriggerRef = useRef(kpigroup83653Props?.enableDisableTrigger);

  // Clear any enable/disable state left over from a previous visit (e.g. tab switch)
  useEffect(() => {
    setkpigroup83653Props((pre:any)=>({...pre, isDisabled:false, enableDisableTrigger:undefined}));
      // setenrolledcoursescard3e55e((pre:any)=>({...pre,isDisabled:null}));
      // setattendanceratecard175cc((pre:any)=>({...pre,isDisabled:null}));
      // setoverallgpacard3e9f2((pre:any)=>({...pre,isDisabled:null}));
      // setpendingassignmentscardfd7a7((pre:any)=>({...pre,isDisabled:null}));
      // setsemesterprogressbfea0((pre:any)=>({...pre,isDisabled:null}));
  }, []);

  //////////Disable/Enable controls based on Events
  useEffect(() => {
  // Skip when no enable or disable action has happened yet (keeps the security readOnly settings),
  // or when the trigger is the stale one from a previous visit (e.g. tab switch)
  const trigger = kpigroup83653Props?.enableDisableTrigger;
  if (trigger == null || trigger === stateEnableDisableTriggerRef.current) return;

  const disabled = kpigroup83653Props?.isDisabled === true;
      setenrolledcoursescard3e55e((pre:any)=>({...pre,isDisabled:disabled}));
      setattendanceratecard175cc((pre:any)=>({...pre,isDisabled:disabled}));
      setoverallgpacard3e9f2((pre:any)=>({...pre,isDisabled:disabled}));
      setpendingassignmentscardfd7a7((pre:any)=>({...pre,isDisabled:disabled}));
      setsemesterprogressbfea0((pre:any)=>({...pre,isDisabled:disabled}));
},[kpigroup83653Props?.isDisabled, kpigroup83653Props?.enableDisableTrigger])

  async function subscreenCheck() {
  }


    const handleOnload=()=>{
  }
  const handleOnChange=async ()=>{

  }
  const handleOnClick= async (selectedItem:any, selectedIndex?: number)=>{

  }
  const kpigroup83653Ref = useRef<any>(null);
  const handleClearSearch = () => {
    kpigroup83653Ref.current?.setSearchParams();
    kpigroup83653Ref.current?.handleSearch({});
  };


  const renderBUttons=()=>{
    return (
      <></>
    )
  }
  return (
    <div 
      style={{          
        gridColumn: '1 / 25',
        gridRow: '76 / 131',
        display: 'grid',
        gridTemplateColumns: 'repeat(24, 1fr)',
        gridTemplateRows: 'repeat(auto-fill, minmax(4px, 1fr))',
        height: '100%',
        overflow: 'auto',
        gridAutoRows: '4px',
        columnGap: '0px',
        backgroundColor:'',
        backgroundImage:"url('')",
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: ''
      }}
      className={'flex flex-col overflow-auto rounded-md '}
       onClick={(e:any)=>{e.stopPropagation()
        handleOnClick({}, 0);
          setemp_v1((pre:any)=>({...pre,_selectedGroup_:"kpigroup"}))
        }}
    >
        {<Cardenrolledcoursescard3e55e  /* 3e55e */ lockedData={lockedData} setLockedData={setLockedData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Cardattendanceratecard175cc  /* 175cc */ lockedData={lockedData} setLockedData={setLockedData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Cardoverallgpacard3e9f2  /* 3e9f2 */ lockedData={lockedData} setLockedData={setLockedData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Cardpendingassignmentscardfd7a7  /* fd7a7 */ lockedData={lockedData} setLockedData={setLockedData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<ProgressBarsemesterprogressbfea0  /* bfea0 */ isDynamic={false } index={idx} item={item} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
    </div>
 )
}

 

function Cardenrolledcoursescard3e55e({lockedData,setLockedData,checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState , setGlobalState] = React.useState<Record<string, any>>({});
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let code : string = "";
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;  
  const toast : Function = useInfoMsg();
  const keyset:any=i18n.keyset("language");
  const routes : AppRouterInstance = useRouter();
  const prevRefreshRef = useRef<any>(false);
  const selected=useRef({});
  //showComponentAsPopup || showArtifactAsModal
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [enrolledcoursescard3e55e, setenrolledcoursescard3e55e]= React.useState<any>({});
  const [attendanceratecard175cc, setattendanceratecard175cc]= React.useState<any>({});
  const [overallgpacard3e9f2, setoverallgpacard3e9f2]= React.useState<any>({});
  const [pendingassignmentscardfd7a7, setpendingassignmentscardfd7a7]= React.useState<any>({});
  const [semesterprogressbfea0, setsemesterprogressbfea0]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  const [enrolledcoursescard3e55eProps, setenrolledcoursescard3e55eProps] = React.useState<Record<string, any>>({});
  ////////////// 
  

  const handleClick=async(value:any):Promise<void>=>{
   }



  const style = {    
    display: 'flex',
    //boxShadow: '0px 10px 15px rgba(0, 0, 0, 0.2)', 
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  if (enrolledcoursescard3e55e?.isHidden) {
    return <></>
  }  
  return (
    <div 
    style={{gridColumn: '2 / 7',gridRow: '6 / 26', gap:'', height: '100%', overflow: 'auto'}} >
      <Card 
        style={style}
        className=""
        theme="normal"
        view="filled"
        label={keyset("Enrolled Courses Card")}
        prefixValue="₹"
        disabled= {enrolledcoursescard3e55e?.isDisabled ? true : false}
        onClick={handleClick}  
        contentAlign={"center"}
        >
      {kpigroup83653?.enrolledcoursescard?kpigroup83653?.enrolledcoursescard:"0"}
      </Card>
      </div>
  )
}

 

function Cardattendanceratecard175cc({lockedData,setLockedData,checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState , setGlobalState] = React.useState<Record<string, any>>({});
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let code : string = "";
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;  
  const toast : Function = useInfoMsg();
  const keyset:any=i18n.keyset("language");
  const routes : AppRouterInstance = useRouter();
  const prevRefreshRef = useRef<any>(false);
  const selected=useRef({});
  //showComponentAsPopup || showArtifactAsModal
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [enrolledcoursescard3e55e, setenrolledcoursescard3e55e]= React.useState<any>({});
  const [attendanceratecard175cc, setattendanceratecard175cc]= React.useState<any>({});
  const [overallgpacard3e9f2, setoverallgpacard3e9f2]= React.useState<any>({});
  const [pendingassignmentscardfd7a7, setpendingassignmentscardfd7a7]= React.useState<any>({});
  const [semesterprogressbfea0, setsemesterprogressbfea0]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  const [attendanceratecard175ccProps, setattendanceratecard175ccProps] = React.useState<Record<string, any>>({});
  ////////////// 
  

  const handleClick=async(value:any):Promise<void>=>{
   }



  const style = {    
    display: 'flex',
    //boxShadow: '0px 10px 15px rgba(0, 0, 0, 0.2)', 
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  if (attendanceratecard175cc?.isHidden) {
    return <></>
  }  
  return (
    <div 
    style={{gridColumn: '8 / 13',gridRow: '6 / 26', gap:'', height: '100%', overflow: 'auto'}} >
      <Card 
        style={style}
        className=""
        theme="normal"
        view="filled"
        label={keyset("Attendance Rate Card")}
        prefixValue="₹"
        disabled= {attendanceratecard175cc?.isDisabled ? true : false}
        onClick={handleClick}  
        contentAlign={"center"}
        >
      {kpigroup83653?.attendanceratecard?kpigroup83653?.attendanceratecard:"0"}
      </Card>
      </div>
  )
}

 

function Cardoverallgpacard3e9f2({lockedData,setLockedData,checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState , setGlobalState] = React.useState<Record<string, any>>({});
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let code : string = "";
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;  
  const toast : Function = useInfoMsg();
  const keyset:any=i18n.keyset("language");
  const routes : AppRouterInstance = useRouter();
  const prevRefreshRef = useRef<any>(false);
  const selected=useRef({});
  //showComponentAsPopup || showArtifactAsModal
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [enrolledcoursescard3e55e, setenrolledcoursescard3e55e]= React.useState<any>({});
  const [attendanceratecard175cc, setattendanceratecard175cc]= React.useState<any>({});
  const [overallgpacard3e9f2, setoverallgpacard3e9f2]= React.useState<any>({});
  const [pendingassignmentscardfd7a7, setpendingassignmentscardfd7a7]= React.useState<any>({});
  const [semesterprogressbfea0, setsemesterprogressbfea0]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  const [overallgpacard3e9f2Props, setoverallgpacard3e9f2Props] = React.useState<Record<string, any>>({});
  ////////////// 
  

  const handleClick=async(value:any):Promise<void>=>{
   }



  const style = {    
    display: 'flex',
    //boxShadow: '0px 10px 15px rgba(0, 0, 0, 0.2)', 
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  if (overallgpacard3e9f2?.isHidden) {
    return <></>
  }  
  return (
    <div 
    style={{gridColumn: '14 / 19',gridRow: '6 / 26', gap:'', height: '100%', overflow: 'auto'}} >
      <Card 
        style={style}
        className=""
        theme="normal"
        view="filled"
        label={keyset("Overall Gpa Card")}
        prefixValue="₹"
        disabled= {overallgpacard3e9f2?.isDisabled ? true : false}
        onClick={handleClick}  
        contentAlign={"center"}
        >
      {kpigroup83653?.overallgpacard?kpigroup83653?.overallgpacard:"0"}
      </Card>
      </div>
  )
}

 

function Cardpendingassignmentscardfd7a7({lockedData,setLockedData,checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [globalState , setGlobalState] = React.useState<Record<string, any>>({});
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let code : string = "";
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;  
  const toast : Function = useInfoMsg();
  const keyset:any=i18n.keyset("language");
  const routes : AppRouterInstance = useRouter();
  const prevRefreshRef = useRef<any>(false);
  const selected=useRef({});
  //showComponentAsPopup || showArtifactAsModal
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [enrolledcoursescard3e55e, setenrolledcoursescard3e55e]= React.useState<any>({});
  const [attendanceratecard175cc, setattendanceratecard175cc]= React.useState<any>({});
  const [overallgpacard3e9f2, setoverallgpacard3e9f2]= React.useState<any>({});
  const [pendingassignmentscardfd7a7, setpendingassignmentscardfd7a7]= React.useState<any>({});
  const [semesterprogressbfea0, setsemesterprogressbfea0]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  const [pendingassignmentscardfd7a7Props, setpendingassignmentscardfd7a7Props] = React.useState<Record<string, any>>({});
  ////////////// 
  

  const handleClick=async(value:any):Promise<void>=>{
   }



  const style = {    
    display: 'flex',
    //boxShadow: '0px 10px 15px rgba(0, 0, 0, 0.2)', 
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }

  if (pendingassignmentscardfd7a7?.isHidden) {
    return <></>
  }  
  return (
    <div 
    style={{gridColumn: '20 / 24',gridRow: '6 / 26', gap:'', height: '100%', overflow: 'auto'}} >
      <Card 
        style={style}
        className=""
        theme="normal"
        view="filled"
        label={keyset("Pending Assignments Card")}
        prefixValue="₹"
        disabled= {pendingassignmentscardfd7a7?.isDisabled ? true : false}
        onClick={handleClick}  
        contentAlign={"center"}
        >
      {kpigroup83653?.pendingassignmentscard?kpigroup83653?.pendingassignmentscard:"0"}
      </Card>
      </div>
  )
}

 
function ProgressBarsemesterprogressbfea0({encryptionFlagCompData,setIsProcessing}:any){    
  /////////////
  //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});  
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});  
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});  
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});  
  const [enrolledcoursescard3e55e, setenrolledcoursescard3e55e]= React.useState<any>({});  
  const [attendanceratecard175cc, setattendanceratecard175cc]= React.useState<any>({});  
  const [overallgpacard3e9f2, setoverallgpacard3e9f2]= React.useState<any>({});  
  const [pendingassignmentscardfd7a7, setpendingassignmentscardfd7a7]= React.useState<any>({});  
  const [semesterprogressbfea0, setsemesterprogressbfea0]= React.useState<any>({});  
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});  
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});  
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});  
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});  
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});  
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});  
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});  
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});  
  //////////////
  const handleCustomCode=async () => {
    let code :any = allCode;
    if (code != '') {
      let codeStates: any = {};
        codeStates['headergroup'] = headergroup08b83,
        codeStates['setheadergroup'] = setheadergroup08b83,
        codeStates['headergroup08b83'] = headergroup08b83Props,
        codeStates['setheadergroup08b83'] = setheadergroup08b83Props,
        codeStates['kpigroup'] = kpigroup83653,
        codeStates['setkpigroup'] = setkpigroup83653,
        codeStates['kpigroup83653'] = kpigroup83653Props,
        codeStates['setkpigroup83653'] = setkpigroup83653Props,
        codeStates['enrolledcoursescard'] = enrolledcoursescard3e55e,
        codeStates['setenrolledcoursescard'] = setenrolledcoursescard3e55e,
        codeStates['attendanceratecard'] = attendanceratecard175cc,
        codeStates['setattendanceratecard'] = setattendanceratecard175cc,
        codeStates['overallgpacard'] = overallgpacard3e9f2,
        codeStates['setoverallgpacard'] = setoverallgpacard3e9f2,
        codeStates['pendingassignmentscard'] = pendingassignmentscardfd7a7,
        codeStates['setpendingassignmentscard'] = setpendingassignmentscardfd7a7,
        codeStates['semesterprogress'] = semesterprogressbfea0,
        codeStates['setsemesterprogress'] = setsemesterprogressbfea0,
        codeStates['chartsgroup'] = chartsgroup13401,
        codeStates['setchartsgroup'] = setchartsgroup13401,
        codeStates['chartsgroup13401'] = chartsgroup13401Props,
        codeStates['setchartsgroup13401'] = setchartsgroup13401Props,
        codeStates['coursestable'] = coursestable836b2,
        codeStates['setcoursestable'] = setcoursestable836b2,
        codeStates['coursestable836b2'] = coursestable836b2Props,
        codeStates['setcoursestable836b2'] = setcoursestable836b2Props,
        codeStates['activitygroup'] = activitygroup4601e,
        codeStates['setactivitygroup'] = setactivitygroup4601e,
        codeStates['activitygroup4601e'] = activitygroup4601eProps,
        codeStates['setactivitygroup4601e'] = setactivitygroup4601eProps,
        codeStates['quickactions'] = quickactions78d4f,
        codeStates['setquickactions'] = setquickactions78d4f,
        codeStates['quickactions78d4f'] = quickactions78d4fProps,
        codeStates['setquickactions78d4f'] = setquickactions78d4fProps,
      customCode = codeExecution(code,codeStates);
      return customCode;
      }
    }
  if (semesterprogressbfea0?.isHidden) {
    return <></>
  }
return (
  <div 
    style={{gridColumn: '2 / 24',gridRow: '32 / 52', gap:'', height: '100%', overflow: 'auto'}} >
    <ProgressBar 
      className=""
        progressType = {'linear'}  
        theme = {'success'}
        text = { ''}

        value = { 60}
    />
  </div>
  )
}

 








function Groupchartsgroup({lockedData={},setLockedData,tableData=[],setTableData,primaryTableData={}, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,paginationDetails,encryptionFlagPageData, nodeData, setNodeData,isFormOpen=false}:any){
  const [refresh, setRefresh] = React.useState<any>(false);
  const [isSecurityHandled, setIsSecurityHandled] = useState(true);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [globalState, setGlobalState] = React.useState<any>({});
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const code:any = "";
  let groupIndex:any = 0;
  const ruleData:any={};
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let idx = "";
  let item = "";
  const { isDark, isHighContrast, bgStyle, textStyle } = useTheme();
  const encryptionFlagComp: boolean = encryptionFlagPageData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagPageData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagPageData?.method;
  let encryptionFlagCompData :any ={
    "flag":encryptionFlagComp,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  };
  const [showFlag, setShowFlag] = React.useState<string>("");
  const securityData:any={};
  const prevRefreshRef = useRef(false);
  const handleOnloadCalledRef = useRef(false);
  const securityCheckPromiseRef = useRef<Promise<any> | null>(null);
  const [allowedComponent,setAllowedComponent]=useState<any>("");
  const toast=useInfoMsg();
  const confirmMsgFlag: boolean = false;
  const [allCode,setAllCode]=useState<any>("");
  const routes = useRouter();
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [ButtonGoRuleData,setButtonGoRuleData]=useState<any>({});
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});   
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});   
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});   
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});   
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});   
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});   
  const [gradetrend57993, setgradetrend57993]= React.useState<any>({});   
  const [gradetrend57993Props, setgradetrend57993Props]= React.useState<any>({});   
  const [marksbysubject53435, setmarksbysubject53435]= React.useState<any>({});   
  const [marksbysubject53435Props, setmarksbysubject53435Props]= React.useState<any>({});   
  const [attendancedistributione643c, setattendancedistributione643c]= React.useState<any>({});   
  const [attendancedistributione643cProps, setattendancedistributione643cProps]= React.useState<any>({});   
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});   
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});   
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});   
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});   
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});   
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});   
  //////////////
  const [open, setOpen] = React.useState(false);
    const {emp_v1, setemp_v1} = React.useState<any>({});   
  async function securityCheck() {

  }

  // Trigger value left over from a previous visit; it must not be re-applied on mount
  const stateEnableDisableTriggerRef = useRef(chartsgroup13401Props?.enableDisableTrigger);

  // Clear any enable/disable state left over from a previous visit (e.g. tab switch)
  useEffect(() => {
    setchartsgroup13401Props((pre:any)=>({...pre, isDisabled:false, enableDisableTrigger:undefined}));
      // setgradetrend57993((pre:any)=>({...pre,isDisabled:null}));
      // setmarksbysubject53435((pre:any)=>({...pre,isDisabled:null}));
      // setattendancedistributione643c((pre:any)=>({...pre,isDisabled:null}));
  }, []);

  //////////Disable/Enable controls based on Events
  useEffect(() => {
  // Skip when no enable or disable action has happened yet (keeps the security readOnly settings),
  // or when the trigger is the stale one from a previous visit (e.g. tab switch)
  const trigger = chartsgroup13401Props?.enableDisableTrigger;
  if (trigger == null || trigger === stateEnableDisableTriggerRef.current) return;

  const disabled = chartsgroup13401Props?.isDisabled === true;
      setgradetrend57993((pre:any)=>({...pre,isDisabled:disabled}));
      setmarksbysubject53435((pre:any)=>({...pre,isDisabled:disabled}));
      setattendancedistributione643c((pre:any)=>({...pre,isDisabled:disabled}));
},[chartsgroup13401Props?.isDisabled, chartsgroup13401Props?.enableDisableTrigger])

  async function subscreenCheck() {
  }


    const handleOnload=()=>{
  }
  const handleOnChange=async ()=>{

  }
  const handleOnClick= async (selectedItem:any, selectedIndex?: number)=>{

  }
  const chartsgroup13401Ref = useRef<any>(null);
  const handleClearSearch = () => {
    chartsgroup13401Ref.current?.setSearchParams();
    chartsgroup13401Ref.current?.handleSearch({});
  };


  const renderBUttons=()=>{
    return (
      <></>
    )
  }
  return (
    <div 
      style={{          
        gridColumn: '1 / 25',
        gridRow: '135 / 290',
        display: 'grid',
        gridTemplateColumns: 'repeat(24, 1fr)',
        gridTemplateRows: 'repeat(auto-fill, minmax(4px, 1fr))',
        height: '100%',
        overflow: 'auto',
        gridAutoRows: '4px',
        columnGap: '0px',
        backgroundColor:'',
        backgroundImage:"url('')",
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: ''
      }}
      className={'flex flex-col overflow-auto rounded-md '}
       onClick={(e:any)=>{e.stopPropagation()
        handleOnClick({}, 0);
          setemp_v1((pre:any)=>({...pre,_selectedGroup_:"chartsgroup"}))
        }}
    >
        {<LineChartsgradetrend57993 /* 57993 */ lockedData={lockedData} setLockedData={setLockedData}  encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<BarChartsmarksbysubject53435 /* 53435 */ lockedData={lockedData} setLockedData={setLockedData}  encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<PieChartsattendancedistributione643c /* e643c */ lockedData={lockedData} setLockedData={setLockedData}  encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
    </div>
 )
}

 


type ContentAlign = "left" | "center" | "right";

interface LineChartslineChartCompProps {
  lockedData:any;
  setLockedData:any;
  encryptionFlagCompData: any;
}

function LineChartsgradetrend57993({ 
    encryptionFlagCompData,
    setIsProcessing
  }: LineChartslineChartCompProps) {
  const [ globalState, setGlobalState ] = React.useState<any>({});
  const [ accessProfile, setAccessProfile ] = React.useState<any>({});
  let data = [
            {
                "name": "Food",
                "amount": 90453
            },
            {
                "name": "Accommodation",
                "amount": 22672
            },
            {
                "name": "Stationery",
                "amount": 15525
            },
            {
                "name": "Travel",
                "amount": 72536
            },
            {
                "name": "Software Purchase",
                "amount": 10325
            }
        ]  
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const prevRefreshRef = useRef(false);
  const skipNextFilterPropsRef = useRef(false);
  const refreshInitRef = useRef(false);
  const toast:any=useInfoMsg();
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState<number>(1);
  /////////////
   //another screen
    const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
    const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
    const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
    const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
    const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
    const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
    const [gradetrend57993, setgradetrend57993]= React.useState<any>({});
    const [marksbysubject53435, setmarksbysubject53435]= React.useState<any>({});
    const [attendancedistributione643c, setattendancedistributione643c]= React.useState<any>({});
    const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
    const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
    const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
    const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
    const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
    const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  const [gradetrend57993Props, setgradetrend57993Props] = React.useState<Record<string, any>>({});
  //////////////




  const handleMapperDetails=async(filterProps?:any,filterFlag?:boolean)=>{
  }

  const handleClick=async(value?:any)=>{
  }


  const handleLineChartClick = async (linechartData: any, index: number, event: React.MouseEvent) => {
    const clickedName = linechartData?.payload?.name;
    await handleClick(clickedName);
  }; 



   if (gradetrend57993?.isHidden) {
    return <></>
  }
  return (
    <div
      className="w-full h-full"
      style={{gridColumn: '2 / 12',gridRow: '6 / 76', gap:'', height: '100%'}}
    >
      <LineChart
        data={data}
        showCurrencySign = "₹"
        title  = "linechart"
        fillContainer={true}
        colors = {["#000000"]}
        className = ""
        contentAlign="left"
        onClick={handleLineChartClick}
      />
    </div>
  );
}
 


type ContentAlign = "left" | "center" | "right";

interface BarChartsbarChartCompProps {
  lockedData:any;
  setLockedData:any;
  encryptionFlagCompData: any;
  setIsProcessing:any;
}
function BarChartsmarksbysubject53435({ 
  encryptionFlagCompData,
  setIsProcessing
}: BarChartsbarChartCompProps) {
  const [ globalState, setGlobalState ] = React.useState<any>({});
  const [ accessProfile, setAccessProfile ] = React.useState<any[]>([]);
  let data = [
            {
                "name": "Food",
                "amount": 90453
            },
            {
                "name": "Accommodation",
                "amount": 22672
            },
            {
                "name": "Stationery",
                "amount": 15525
            },
            {
                "name": "Travel",
                "amount": 72536
            },
            {
                "name": "Software Purchase",
                "amount": 10325
            }
        ]
  
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const prevRefreshRef = useRef<any>(false);
  const skipNextFilterPropsRef = useRef(false);
  const refreshInitRef = useRef(false);
  const toast : Function = useInfoMsg();
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState<number>(1);
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});    
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});    
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});    
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});    
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});    
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});    
  const [gradetrend57993, setgradetrend57993]= React.useState<any>({});    
  const [marksbysubject53435, setmarksbysubject53435]= React.useState<any>({});    
  const [attendancedistributione643c, setattendancedistributione643c]= React.useState<any>({});    
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});    
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});    
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});    
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});    
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});    
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});    
  const [marksbysubject53435Props, setmarksbysubject53435Props] = React.useState<Record<string, any>>({});
  //////////////




  const handleMapperDetails=async(filterProps?:any,filterFlag?:boolean)=>{
  }

  const handleClick=async(value?:any)=>{
  }


  const handleBarClick = async (barData: any, index: number, event: React.MouseEvent) => {
    const clickedName = barData?.payload?.name;
    await handleClick(clickedName);
  };


  if (marksbysubject53435?.isHidden) {
    return <></>
  }
  return (
    <div
      className="w-full h-full"
      style={{gridColumn: '14 / 24',gridRow: '6 / 76', gap:'', height: '100%'}}
    >
      <BarChart
        data={data}
        showCurrencySign = "₹"
        title  = "barchart"
        fillContainer={true}
        colors = {["#000000"]}
        className = ""
        chartType='category'
        contentAlign="left"
        onClick={handleBarClick}
      />
    </div>
  );
   
}
 


type ContentAlign = "left" | "center" | "right";

interface PieChartspieChartCompProps {
  lockedData:any;
  setLockedData:any;
  encryptionFlagCompData: any;
  setIsProcessing:any;
}

function PieChartsattendancedistributione643c({ 
  lockedData,
  setLockedData,
  encryptionFlagCompData,
  setIsProcessing
}: PieChartspieChartCompProps) {
  const [ globalState, setGlobalState ] = React.useState<any>({});
  const [ accessProfile, setAccessProfile ] = React.useState<any>({});
  let data = [
            {
                "name": "Food",
                "amount": 90453
            },
            {
                "name": "Accommodation",
                "amount": 22672
            },
            {
                "name": "Stationery",
                "amount": 15525
            },
            {
                "name": "Travel",
                "amount": 72536
            },
            {
                "name": "Software Purchase",
                "amount": 10325
            }
        ]
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const prevRefreshRef = useRef(false);
  const skipNextFilterPropsRef = useRef(false);
  const refreshInitRef = useRef(false);
  const toast:any=useInfoMsg();
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState<number>(1);
  
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [gradetrend57993, setgradetrend57993]= React.useState<any>({});
  const [marksbysubject53435, setmarksbysubject53435]= React.useState<any>({});
  const [attendancedistributione643c, setattendancedistributione643c]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  const [attendancedistributione643cProps, setattendancedistributione643cProps] = React.useState<Record<string, any>>({});
  //////////////




  const handleMapperDetails=async(filterProps?:any,filterFlag?:boolean)=>{
  }

  const handleClick=async(value?:any)=>{
  }


  const handlePieClick = async (pieData: any, index: number, event: React.MouseEvent) => {
    const clickedName = pieData?.name;
    await handleClick(clickedName);
  }; 


  if (attendancedistributione643c?.isHidden) {
    return <></>
  }
  return (
    <div
      className="w-full h-full"
      style={{gridColumn: '2 / 24',gridRow: '82 / 152', gap:'', height: '100%'}}
    >
      <PieChart
        data={data}
        showCurrencySign = "₹"
        title  = "piechart"
        fillContainer={true}
        colors = {["#000000"]}
        className = ""
        contentAlign="left"
        onClick={handlePieClick}
      />      
    </div>
  )
  
}
 








function Groupcoursestable({lockedData={},setLockedData,tableData=[],setTableData,primaryTableData={}, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,paginationDetails,encryptionFlagPageData, nodeData, setNodeData,isFormOpen=false}:any){
  const [refresh, setRefresh] = React.useState<any>(false);
  const [isSecurityHandled, setIsSecurityHandled] = useState(true);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [globalState, setGlobalState] = React.useState<any>({});
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const code:any = "";
  let groupIndex:any = 0;
  const ruleData:any={};
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let idx = "";
  let item = "";
  const { isDark, isHighContrast, bgStyle, textStyle } = useTheme();
  const encryptionFlagComp: boolean = encryptionFlagPageData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagPageData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagPageData?.method;
  let encryptionFlagCompData :any ={
    "flag":encryptionFlagComp,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  };
  const [showFlag, setShowFlag] = React.useState<string>("");
  const securityData:any={};
  const prevRefreshRef = useRef(false);
  const handleOnloadCalledRef = useRef(false);
  const securityCheckPromiseRef = useRef<Promise<any> | null>(null);
  const [allowedComponent,setAllowedComponent]=useState<any>("");
  const toast=useInfoMsg();
  const confirmMsgFlag: boolean = false;
  const [allCode,setAllCode]=useState<any>("");
  const routes = useRouter();
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [ButtonGoRuleData,setButtonGoRuleData]=useState<any>({});
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});   
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});   
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});   
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});   
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});   
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});   
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});   
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});   
  const [coursename6878a, setcoursename6878a]= React.useState<any>({});   
  const [coursename6878aProps, setcoursename6878aProps]= React.useState<any>({});   
  const [instructor4acd5, setinstructor4acd5]= React.useState<any>({});   
  const [instructor4acd5Props, setinstructor4acd5Props]= React.useState<any>({});   
  const [schedule211d3, setschedule211d3]= React.useState<any>({});   
  const [schedule211d3Props, setschedule211d3Props]= React.useState<any>({});   
  const [grade7ef6d, setgrade7ef6d]= React.useState<any>({});   
  const [grade7ef6dProps, setgrade7ef6dProps]= React.useState<any>({});   
  const [statusfcf00, setstatusfcf00]= React.useState<any>({});   
  const [statusfcf00Props, setstatusfcf00Props]= React.useState<any>({});   
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});   
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});   
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});   
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});   
  //////////////
  const [open, setOpen] = React.useState(false);
    const {emp_v1, setemp_v1} = React.useState<any>({});   
  async function securityCheck() {

  }

  // Trigger value left over from a previous visit; it must not be re-applied on mount
  const stateEnableDisableTriggerRef = useRef(coursestable836b2Props?.enableDisableTrigger);

  // Clear any enable/disable state left over from a previous visit (e.g. tab switch)
  useEffect(() => {
    setcoursestable836b2Props((pre:any)=>({...pre, isDisabled:false, enableDisableTrigger:undefined}));
      // setcoursename6878a((pre:any)=>({...pre,isDisabled:null}));
      // setinstructor4acd5((pre:any)=>({...pre,isDisabled:null}));
      // setschedule211d3((pre:any)=>({...pre,isDisabled:null}));
      // setgrade7ef6d((pre:any)=>({...pre,isDisabled:null}));
      // setstatusfcf00((pre:any)=>({...pre,isDisabled:null}));
  }, []);

  //////////Disable/Enable controls based on Events
  useEffect(() => {
  // Skip when no enable or disable action has happened yet (keeps the security readOnly settings),
  // or when the trigger is the stale one from a previous visit (e.g. tab switch)
  const trigger = coursestable836b2Props?.enableDisableTrigger;
  if (trigger == null || trigger === stateEnableDisableTriggerRef.current) return;

  const disabled = coursestable836b2Props?.isDisabled === true;
      setcoursename6878a((pre:any)=>({...pre,isDisabled:disabled}));
      setinstructor4acd5((pre:any)=>({...pre,isDisabled:disabled}));
      setschedule211d3((pre:any)=>({...pre,isDisabled:disabled}));
      setgrade7ef6d((pre:any)=>({...pre,isDisabled:disabled}));
      setstatusfcf00((pre:any)=>({...pre,isDisabled:disabled}));
},[coursestable836b2Props?.isDisabled, coursestable836b2Props?.enableDisableTrigger])

  async function subscreenCheck() {
  }


    const handleOnload=()=>{
  }
  const handleOnChange=async ()=>{

  }
  const handleOnClick= async (selectedItem:any, selectedIndex?: number)=>{

  }
  const coursestable836b2Ref = useRef<any>(null);
  const handleClearSearch = () => {
    coursestable836b2Ref.current?.setSearchParams();
    coursestable836b2Ref.current?.handleSearch({});
  };


  const renderBUttons=()=>{
    return (
          <></>
    )
  }
  return (
    <div 
      style={{          
        gridColumn: '1 / 25',
        gridRow: '294 / 433',
        overflow: 'visible',
        backgroundColor:'',
        backgroundImage:"url('')",
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: ''
      }}
      className={'flex flex-col overflow-auto rounded-md '}
       onClick={(e:any)=>{e.stopPropagation()
        handleOnClick({}, 0);
          setemp_v1((pre:any)=>({...pre,_selectedGroup_:"coursestable"}))
        }}
    >
      <div className='flex flex-col h-full w-full min-w-0 overflow-auto'>
        <div className='flex flex-1 w-full min-h-0'>
       {<Tablecoursestable836b2 headerButtonsRenders={renderBUttons}
        tableData={tableData} setTableData={setTableData} lockedData={lockedData} setLockedData={setLockedData}  primaryTableData={primaryTableData} setPrimaryTableData={setPrimaryTableData}  refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData} paginationDetails={paginationDetails} open={open} setOpen={setOpen} ref={coursestable836b2Ref} ButtonGoRuleData={ButtonGoRuleData} setButtonGoRuleData ={setButtonGoRuleData} setIsProcessing={setIsProcessing}/>}
      </div>
      </div>
    </div>
 )
}

 
function SourceIdFilter(eventProperty:any,matchingSequence?:string){
  let ans : any[] = [];
  let id : string = "";
  if(eventProperty.name=='saveHandler' && eventProperty.sequence == matchingSequence)
  {
    return [eventProperty.id]
  }
  if(eventProperty.name=='eventEmitter' && eventProperty.sequence == matchingSequence)
  {
    return [eventProperty.id]
  }
  for(let i=0;i<eventProperty?.children?.length;i++)
  {
    let temp:any=SourceIdFilter(eventProperty?.children[i],matchingSequence)
    if(temp.length)
    {
      ans.push(eventProperty?.children[i].id)
      id=id+"|"+eventProperty?.children[i].id
      ans.push(...temp)
    }
  }
  return ans
}
function Tablecoursestable836b2({headerButtonsRenders=()=>{return<></>},headerPosition="",headerText="",lockedData,setLockedData,primaryTableData, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch, setRefetch,setData,encryptionFlagCompData,paginationDetails,open, setOpen, ref, ButtonGoRuleData, setButtonGoRuleData}: any){
  const {globalState , setGlobalState} = React.useState<any>({});
  const tableName = "coursestable"
  const {validate , setValidate} = React.useState<any>({});
  const {validateRefetch , setValidateRefetch} = React.useState<any>({});
  const {refresh, setRefresh} = React.useState<boolean>(false);
  const {memoryVariables, setMemoryVariables} = React.useState<any>({});
  const {accessProfile, setAccessProfile} = React.useState<any>({});
  const [disable,setDisable] = useState(false);
  let orgDetails:any={};
  let colourIndicatorCols:any= [] ;
  let defaultColumns = [
  {
    "id": "coursename",
    "nodeid": "824e1342597745e3b0d405ebffc6878a",
    "name": "Course Name",
    "meta": {
      "sort": true
    },
    "className": "",
    "align": "left",
    "hide": false,
    "isSearch": false,
    "colourIndicator": []
  },
  {
    "id": "instructor",
    "nodeid": "1fbf8b589be841cd9a0b013ef4a4acd5",
    "name": "Instructor",
    "meta": {
      "sort": true
    },
    "className": "",
    "align": "left",
    "hide": false,
    "isSearch": false,
    "colourIndicator": []
  },
  {
    "id": "schedule",
    "nodeid": "f7e47bde98a34a9daba868621bc211d3",
    "name": "Schedule",
    "meta": {
      "sort": true
    },
    "className": "",
    "align": "left",
    "hide": false,
    "isSearch": false,
    "colourIndicator": []
  },
  {
    "id": "grade",
    "nodeid": "be3e5a0864044784ab4b75b88677ef6d",
    "name": "Grade",
    "meta": {
      "sort": true
    },
    "className": "",
    "align": "left",
    "hide": false,
    "isSearch": false,
    "colourIndicator": []
  },
  {
    "id": "status",
    "nodeid": "6a0e3de2a64e40528d0be5cd4e0fcf00",
    "name": "Status",
    "meta": {
      "sort": true
    },
    "className": "",
    "align": "left",
    "hide": false,
    "isSearch": false,
    "colourIndicator": []
  }
] ;
  for (let i = 0; i < defaultColumns.length; i++) {
    defaultColumns[i].id = defaultColumns[i].id.toLowerCase();
  }

  //////////


// Separate component for row actions to avoid hooks violations
const RowActionComponent = React.memo(({index, allData, setRefetch, encryptionFlagCompData,security=[]}: any) => {
  const [isPopoverOpen, setPopoverOpen] = useState(false);
  const popoverButtonElement = useRef(null);
  let filteredData: any = {};
  if (allData.length !== 0) {
    filteredData = allData[index] || {};
  }
  function handlePopupData() {
    return (
      <div className='flex flex-col gap-1'>
      </div>
    );
  }
  return (
    <div className="flex justify-center">
      <Button ref={popoverButtonElement}  view='flat' pin="round-round" className="text-lg flex h-full !w-5 " onClick={() => setPopoverOpen(true)}><Icon data={"RxDotsVertical"} size={20} fillContainer={false}/></Button>
      <Popup
        anchorRef={popoverButtonElement}
        open={isPopoverOpen}
        onClose={() => setPopoverOpen(false)}
        disablePortal={false}
        placement='right'
        className='w-[11vw]'
      >
        {handlePopupData()}
      </Popup>
    </div>
  );
});
RowActionComponent.displayName = 'RowActionComponent';






  ///////////
  function inferFakerValue(column: any) {
  const id = column.id.toLowerCase();

  // 🎨 If colourIndicator is defined — choose a random key
  if (column.colourIndicator?.length) {
    const randomStatus = faker.helpers.arrayElement(column.colourIndicator);
    return randomStatus.key;
  }

  // 💬 Text fields
  if (id.includes('name') || id.includes('title')) return faker.commerce.productName();

  // 💰 Amount / total
  if (id.includes('amount') || id.includes('total') || id.includes('price'))
    return faker.finance.amount({ min: 100, max: 5000, dec: 2 });

  // 📅 Date or formatted date
  if (id.includes('date') || id.includes('time'))
    return faker.date.recent({ days: 30 }).toISOString().split('T')[0];

  // 🔢 Numbers / counts
  if (id.includes('count') || id.includes('num') || id.includes('id'))
    return faker.number.int({ min: 1, max: 1000 });

  // ✅ Booleans / status flags
  if (id.startsWith('is_') || id.includes('flag'))
    return faker.datatype.boolean();

  // 🧾 Default fallback
  return faker.lorem.word();
}

// Generate a single record
function generateMockRecord(schema: any[]) {
  const record: Record<string, any> = {};
  schema.forEach((col) => {
    record[col.id] = inferFakerValue(col);
  });
  return record;
}

// Generate multiple records
function generateMockData(schema: any[], count = 70) {
  return Array.from({ length: count }, () => generateMockRecord(schema));
}

let mockData = generateMockData(defaultColumns);
  const [translatedColumns,setTranslatedColumns]= useState<any>([])
  const securityData:any={}
  const encryptionFlagCont: boolean = encryptionFlagCompData?.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData?.dpd
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData?.method
  const upId: string | any = getCookie('upId')
  let dfKey: string | any
  let dfdType : string | any
  const toast =useInfoMsg()
  const [columns,setColumns]=useState<any>([])
  const [allCode, setAllCode] = React.useState(orgDetails?.code);
  const [paginationData, setPaginationData] = React.useState({
    page: 0,
    pageSize: 0,
    total: 0,
  })
  const routes = useRouter()
  const prevRefreshRef = useRef(false);
  const refreshInitRef = useRef(false);
  const prevSearchFilterRef = useRef("");
  const prevFilterPayloadRef = useRef("");
  const skipNextFilterPropsRef = useRef(false);
  const fetchDataAbortRef = useRef<AbortController | null>(null);
  const lastLockedDataRef = useRef<any>(null);
  const skipUnlockRef = useRef(false)
  const lockedDataRef = useRef(lockedData)
  const myLockedIdsRef = useRef<any[]>([])
  const selectFirstRecordPendingRef = useRef<any>(null)
  const [loading, setLoading]= useState<boolean>(false)
  const [allData, setAllData] = React.useState<any>([]);
  const [allDataObject, setAllDataObject] = React.useState<any>([]);
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [assetDataReady, setAssetDataReady] = React.useState<boolean>(false);
  const [searchFilterFlag, setSearchFilterFlag] = useState(false);
  const keyset:any=i18n.keyset("language") 
  const [needLockingAndRule, setNeedLockingAndRule] = useState<any>({
    lockMode: 'Single',
    ttl: ''
  })
  const [DFkeyAndRule, setDFkeyAndRule] = React.useState({
    isRulePresent:false,
    dfKey:"",
    dfdType:""
  })
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [coursename6878a, setcoursename6878a]= React.useState<any>({});
  const [instructor4acd5, setinstructor4acd5]= React.useState<any>({});
  const [schedule211d3, setschedule211d3]= React.useState<any>({});
  const [grade7ef6d, setgrade7ef6d]= React.useState<any>({});
  const [statusfcf00, setstatusfcf00]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////
  const [goruleData,setGoruleData]=useState<any>({})
  function getValueByPath(obj: any, path: string): any {
    return path.split('.').reduce((acc, key) => acc?.[key], obj);
  }

  // Utility to get nested value
  function getValueByPathForNested(obj: any, path: string): any {
    const keys = path.replace(/\[(\w+)\]/g, '.$1').split('.');
    return keys.reduce((acc, key) => acc?.[key], obj);
  }

  // Clean the mapper path
  function extractPath(sourcekey: string): string {
    const rawPath = sourcekey.split('|').pop() ?? '';
    // remove items.properties. since your actual data has direct keys
    return rawPath
      .replace(/items\.properties\./g, '')
      .replace(/items\./g, '')
      .replace(/properties\./g, '');
  }
    function getColumnTypeFromSchema(schemaNode: any, columnId: string): string {
    const nodeType = schemaNode?.nodeType;
    const schema = schemaNode?.schema;

    if (!schema || !columnId) return 'string';

    if (nodeType === 'datasetnode' || nodeType === 'datasetschemanode') {
      if (schema?.type === 'object') {
        return schema?.properties?.[columnId]?.type || 'string';
      } else if (schema?.type === 'array') {
        return schema?.items?.properties?.[columnId]?.type || 'string';
      }
    } else if (nodeType === 'apinode') {
      const responseSchema = schema?.responses?.["200"]?.content?.["application/json"]?.schema;
      if (responseSchema?.type === 'object') {
        return responseSchema?.properties?.[columnId]?.type || 'string';
      } else if (responseSchema?.type === 'array') {
        return responseSchema?.items?.properties?.[columnId]?.type || 'string';
      }
    } else if (nodeType === 'dbnode') {
      if (Array.isArray(schema)) {
        const col = schema.find((c: any) => c.name === columnId);
        return col?.type || 'string';
      }
    }

    return 'string';
  }

  function formatNumberWithCommas(value: any): string | any {
    if (value === null || value === undefined || value === '') return value;
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num) || !isFinite(num)) return value;
    if (typeof value === 'string' && !/^-?\d+(\.\d+)?$/.test(value.trim())) return value;
    return num.toLocaleString('en-US');
  }
  const GetTableDetails = async () => {
    mapperData = [];
    schemaDataDFO = {};
    mappperNodeId = "";
    setGoruleData(goRuleData ||{})
    let schemaData:any = {}
    if(schemaDataDFO  && mappperNodeId){
      schemaDataDFO?.map((ele:any)=>{
        if(ele.nodeId==mappperNodeId){
          if (ele?.nodeType == 'datasetnode' || ele?.nodeType == 'datasetschemanode'){
          if (ele?.schema?.type == "object") {
              schemaData = ele?.schema?.properties;
          }else if (ele?.schema?.type == "array") {
              schemaData = ele?.schema?.items?.properties;
          }                            
          }else if (ele?.nodeType == 'apinode') {
          if (ele?.schema?.responses["200"].content["application/json"].schema?.type == "object") {
              schemaData = ele?.schema?.responses["200"].content["application/json"].schema?.properties;
          }else if (ele?.schema?.responses["200"].content["application/json"].schema?.type == "array") {
              schemaData = ele?.schema?.responses["200"].content["application/json"].schema?.items?.properties;
          }
          }else if (ele?.nodeType == 'dbnode') {
          let temp:any = {}
          if (Array.isArray(ele?.schema)) {
          ele?.schema.map((cols:any)=>{
              temp[cols.name]={type:cols.type}
          })
          }
          schemaData = temp;
          } 
        }
      })
    }
    let altertColumns:any=[];
    let allowesColumns:any=[];
    defaultColumns.map((cols:any)=>{
      let temp:any = cols
      {
        if(!(accessProfile in securityData) || !securityData[accessProfile]?.blockedControls?.includes(cols.id))
        {
          allowesColumns.push(temp)
        }
      }
    })
    setColumns(allowesColumns); 
    for (let i = 0; i < allowesColumns.length; i++) {
      for (let j = 0; j < mapperData.length; j++) {
        if (allowesColumns[i].id === mapperData[j]?.elementname.toLowerCase()) {
          let nodeId = mapperData[j]?.sourcekey.split("|")[1];
          let path = mapperData[j]?.sourcekey.split("|")[2];
          for (let k = 0; k < schemaDataDFO.length; k++) {
            if (schemaDataDFO[k].nodeId === nodeId) {                    
              const columnType = getColumnTypeFromSchema(schemaDataDFO[k], allowesColumns[i].id);
              altertColumns.push({...allowesColumns[i], type: columnType})
            }                 
          }
        }
      }
      if(allowesColumns[i].type== '__ActionDetails__')
      {
        altertColumns.push(allowesColumns[i])
      }            
    }
          // allowesColumns.map((defaultRenderItem:any)=>{
          //   if(defaultRenderItem.id in schemaData)
          //   {
          //     altertColumns.push({...defaultRenderItem,type:schemaData[defaultRenderItem.id].type || 'string'})
          //   }
          // })
    const translatedColumnsData = altertColumns.map((col:any) => ({
      ...col,
      name: keyset(col?.name), 
      }));
    setTranslatedColumns(translatedColumnsData)
    // for pagination data page ,count and dfkey
    setPaginationData((pre: any) => ({
      ...pre,
      page: 1,
      pageSize: 10
    }))

    setDFkeyAndRule((pre:any)=>({
      ...pre,
        isRulePresent:false,
        dfKey:"",
        dfdType:""
    }))

    dfKey = ""
    dfdType =""
    
    // for lock mode and ttl - independent of tableProps.needLocking
    setNeedLockingAndRule((pre: any) => ({
      ...pre,
      lockMode:"Single",
      ttl :0
    }))
  }

  const [SearchParams,setSearchParams] = useState<any>({})

  const latestLockStateRef = useRef({ needLockingAndRule, lockedData, allData, coursestable836b2 })
  useEffect(() => {
    latestLockStateRef.current = { needLockingAndRule, lockedData, allData, coursestable836b2 }
  })

    const setLockMode=async(ids:any)=>{
    const { needLockingAndRule, lockedData, allData, coursestable836b2 } = latestLockStateRef.current
    /// setcoursestable836b2Props
    let postIds: any = []
    let processIds: any = []
    let selectedData:any=[];
    if(needLockingAndRule.lockMode=='Single'){
      // its for ui level selected list show for single select
      if (ids.length == 0) {
        setLockedData({
      ...lockedData,
      processIds: processIds,
      data:selectedData,
      primaryKeys: [],
      lockMode: needLockingAndRule,
      ttl: needLockingAndRule.ttl
    })
        lastLockedDataRef.current = { primaryKeys: [] }
        myLockedIdsRef.current = []
        lockedDataRef.current = { primaryKeys: [] }
        let keys:any
        setcoursestable836b2Props((pre:any)=>({...pre,selectedData:{}, selectedIds:[]}))
        setLockedData((pre:any)=>({...pre,data:[]}))
        return
      }

      coursestable836b2.filter((item:any,id:number)=>{
        if (ids.at(-1)==item.id){
          selectedData?.push(allData[id])
          postIds.push(item.id)
          processIds.push(item?.trs_process_id)
        }
      })

        let index = Number(ids[ids.length - 1])
        let row:any = {}
        allData?.map((data:any,i:any)=>{
          if(data?.id==ids[ids.length - 1])
          {
            index=i
            row=data
          }
        })

      //////////
      //////////
       setcoursestable836b2Props((pre:any)=>({...pre,selectedData:{...row,...selectedData?.at(0)||{}}, selectedIds:[ids[ids.length-1]]}))
    }
    else if(needLockingAndRule.lockMode==='Multi'){
      // its for ui level selected list show for multi select
      let selectedMultiData:any=[]
      coursestable836b2.filter((item:any,id:number)=>{
        if (ids.includes(item.id)){
          selectedMultiData?.push(item)
          selectedData?.push(item)
          postIds.push(item.id) 
          processIds.push(item?.trs_process_id)
        } 
      })
      let index = Number(ids[ids.length - 1])
        let row:any = {}
        allData?.map((data:any,i:any)=>{
          if(data?.id==ids[ids.length - 1])
          {
            index=i
            row=data
          }
        })

      setcoursestable836b2Props((pre:any)=>({...pre, selectedIds:ids}))

                  
    }
    let index = Number(ids[ids.length - 1])
      let row:any = {}
      allData?.map((data:any,i:any)=>{
        if(data?.id==ids[ids.length - 1])
        {
          index=i
          row=data
        }
      })
    let checkedData: any = selectedPaginationData
    if (checkedData.length) {
      let itsAlreadyThere: boolean = false
      selectedPaginationData.map((item: any) => {
        if (item.page == paginationData.page) {
          itsAlreadyThere = true
        }
      })
      if (itsAlreadyThere) {
        for (let i = 0; i < checkedData.length; i++) {
          if (checkedData[i].page == paginationData.page) {
            checkedData[i].data = ids
            break
          }
        }
      } else {
        checkedData = [
          ...checkedData,
          {
            page: paginationData.page,
            data: ids
          }
        ]
      }
    } else {
      checkedData.push({
        page: paginationData.page,
        data: ids
      })
    }
    setSelectedPaginationData(checkedData)

    setLockedData({
      ...lockedData,
      processIds: processIds,
      data:selectedData,
      primaryKeys: postIds,
      lockMode: needLockingAndRule,
      ttl: needLockingAndRule.ttl,
      selectedData:selectedData
    })
    lastLockedDataRef.current = { primaryKeys: postIds }
    myLockedIdsRef.current = postIds
    lockedDataRef.current = { primaryKeys: postIds }

    let customCode:any=""
    if (allCode != '') {
      let codeStates: any = {};
        codeStates['headergroup'] = headergroup08b83,
        codeStates['setheadergroup'] = setheadergroup08b83,
        codeStates['headergroup08b83'] = headergroup08b83Props,
        codeStates['setheadergroup08b83'] = setheadergroup08b83Props,
        codeStates['kpigroup'] = kpigroup83653,
        codeStates['setkpigroup'] = setkpigroup83653,
        codeStates['kpigroup83653'] = kpigroup83653Props,
        codeStates['setkpigroup83653'] = setkpigroup83653Props,
        codeStates['chartsgroup'] = chartsgroup13401,
        codeStates['setchartsgroup'] = setchartsgroup13401,
        codeStates['chartsgroup13401'] = chartsgroup13401Props,
        codeStates['setchartsgroup13401'] = setchartsgroup13401Props,
        codeStates['coursestable'] = coursestable836b2,
        codeStates['setcoursestable'] = setcoursestable836b2,
        codeStates['coursestable836b2'] = coursestable836b2Props,
        codeStates['setcoursestable836b2'] = setcoursestable836b2Props,
        codeStates['coursename'] = coursename6878a,
        codeStates['setcoursename'] = setcoursename6878a,
        codeStates['instructor'] = instructor4acd5,
        codeStates['setinstructor'] = setinstructor4acd5,
        codeStates['schedule'] = schedule211d3,
        codeStates['setschedule'] = setschedule211d3,
        codeStates['grade'] = grade7ef6d,
        codeStates['setgrade'] = setgrade7ef6d,
        codeStates['status'] = statusfcf00,
        codeStates['setstatus'] = setstatusfcf00,
        codeStates['activitygroup'] = activitygroup4601e,
        codeStates['setactivitygroup'] = setactivitygroup4601e,
        codeStates['activitygroup4601e'] = activitygroup4601eProps,
        codeStates['setactivitygroup4601e'] = setactivitygroup4601eProps,
        codeStates['quickactions'] = quickactions78d4f,
        codeStates['setquickactions'] = setquickactions78d4f,
        codeStates['quickactions78d4f'] = quickactions78d4fProps,
        codeStates['setquickactions78d4f'] = setquickactions78d4fProps,
      customCode = codeExecution(allCode,codeStates);
      return customCode;
    }

  }
  const [selectedPaginationData, setSelectedPaginationData] = useState<any[]>(
      []
    )
  const [settings, setSettings] = useState<any>();
  const handleUpdate = (page:any, pageSize:any) =>{
    let searchParams:any = nullFilter(SearchParams);
    setcoursestable836b2Props((pre:any)=>({...pre, selectedIds:[]}))
    let checkedData: any = selectedPaginationData
    if (checkedData.length) {
      for (let i = 0; i < checkedData.length; i++) {
        if (checkedData[i].page == page) {
          setcoursestable836b2Props((pre:any)=>({...pre, selectedIds:checkedData[i].data}))
        }
      }
    }
    setPaginationData(prevState => ({ ...prevState, page, pageSize }))
    fetchData(page, pageSize,searchParams,DFkeyAndRule,DFkeyAndRule?.isRulePresent,false,filterPropsData,filterPropsData?true:false)
  }

  async function fetchData(page:any = 1, pageSize:any = 10, searchParams = {},dfKey:any,isRulePresent:any=false,isOnLoad = false,filterProps?:any,itsFromRefreshHandler:any=false,sortingDetails:any={}){
  }
////////////////////////////////
  const RowAction = async({item,index,nodeName}: any) => {
    let filteredData:any={}
    if(allData.length!=0)
    {
      let index =-1
      let row:any = {}
      allData?.map((data:any,i:any)=>{
        if(data?.id==item?.id)
        {
          index=i
          row=data
        }
      })
      filteredData=flattenKeepInner(allData[index]||{})
    }
  };

  const progressBarIndicator = (keyValue:any=[], comingValue:any) => {
    const bands = (keyValue||[]).filter((band:any)=>band && band?.endValue!==undefined && band?.endValue!==null && band?.endValue!=='')
    if(bands.length===0) return comingValue

    const numericValue = typeof comingValue === 'number'
      ? comingValue
      : parseFloat(String(comingValue ?? '').replace(/[^0-9.-]/g, ''))
    if(numericValue===null || numericValue===undefined || isNaN(numericValue)) return comingValue

    const sortedBands = [...bands].sort((a:any,b:any)=>(Number(a?.endValue)||0)-(Number(b?.endValue)||0))
    const maxValue = Number(sortedBands[sortedBands.length-1]?.endValue)||0
    const activeBand = sortedBands.find((band:any)=> numericValue <= (Number(band?.endValue)||0)) || sortedBands[sortedBands.length-1]

    const percentage = maxValue>0 ? Math.min(100, Math.max(0,(numericValue/maxValue)*100)) : 0

    // 0% => red, 50% => yellow, 100% => green (continuous hue sweep 0 -> 120)
    const hue = (percentage/100)*120
    const barColor = 'hsl('+hue+', 72%, 48%)'
    const trackColor = 'hsla('+hue+', 72%, 48%, 0.16)'

    const unitLabel = activeBand?.description || ''

    return (
      <Tooltip title={[String(comingValue ?? ''), unitLabel].filter(Boolean).join(' ')} placement="top-start">
        <div className="flex flex-col justify-center gap-1 w-full min-w-[6.25rem] max-w-[11rem] py-1">
          <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: trackColor }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: percentage+'%', backgroundColor: barColor }}
            />
          </div>
          <span className="flex items-center gap-1 text-xs font-semibold leading-none whitespace-nowrap">
            {activeBand?.icon ? <Icon data={activeBand?.icon} size={14} fillContainer={false}/> : null}
            {comingValue}
            {unitLabel ? <span className="font-normal opacity-70">{unitLabel}</span> : null}
          </span>
        </div>
      </Tooltip>
    )
  };
 const colurIndicator = (keyValue:any=[], comingValue:any, indicatorType?:string) => {
    // Default colors: green, red, orange
    const defaultColors = ['#22c55e', '#ef4444', '#f97316'];
    const random1to10 = Math.floor(Math.random() * 10) + 1;

    let customeUI: JSX.Element | null = null;
    if(indicatorType == "progressBar"){
      return progressBarIndicator(keyValue, random1to10)
    }

    // Normalize the incoming value for comparison
    const normalizedComingValue = String(comingValue).trim();

    // Find matching configuration
    for (let i = 0; i < keyValue.length; i++) {
      const normalizedKey = String(keyValue[i]?.key || '').trim();

      if (normalizedKey === normalizedComingValue) {
        // Use configured color or color based on index
        const backgroundColor = keyValue[i]?.colorCode || defaultColors[i % defaultColors.length];
        const icon = keyValue[i]?.icon;

        if (indicatorType === 'rounded') {
            customeUI = (
              <div 
              className="flex rounded-full aspect-square h-5 w-5 justify-center items-center shrink-0"
              style={{ backgroundColor }}>
              </div>
            );
        } else if (indicatorType === 'rectangle') {
          // For rectangle type, show colored background with icon or text
          customeUI = (
            <div
              className="flex h-full p-2 justify-center w-[20%]"
              style={{ backgroundColor }}
            >
              {icon && icon.trim() !== '' ? (
                <Icon data={icon} size={20} fillContainer={false}/>
              ) : (
                comingValue
              )}
            </div>
          );
        } else {
          // Default: show colored background with icon or text
          customeUI = (
              <div 
              className="flex rounded-full aspect-square h-5 w-5 justify-center items-center shrink-0"
              style={{ backgroundColor }}>
              </div>
            );
        }
        break;
      }
    }
    if(!customeUI)
    {
      return comingValue
    }

    return customeUI;
  };


  async function UpdatedDataHandle(filterProps?: any) { 
  }
  


  const handlePrimaryTable = () => {
    let findData = coursestable836b2Props?.selectedIds[coursestable836b2Props?.selectedIds?.length-1]
    if(Array.isArray(coursestable836b2) && coursestable836b2.length>0)
    {
      let data = coursestable836b2.find((data:any)=>(data?.id==findData))||{}
      setPrimaryTableData({
        ...primaryTableData,
        primaryKey: "id",
        value: data["id"],
        parentData: data
      })
    }
  }



  const handleAssetPageReady = () => {
    setAssetDataReady(true);
    setIsProcessing(false);
  }
  const handleOnRowClick=async(data?:any,ids?:any)=>{
  }

  // selectFirstRecord auto-selects the first row, but the bindtran mappings live in
  // handleOnRowClick - run it for that row once the fetched data is in state.
  useEffect(() => {
    const pendingUuid = selectFirstRecordPendingRef.current
    if (pendingUuid == null) return
    if (!allData?.length || !allDataObject?.length || !translatedColumns?.length) return
    const row = allDataObject.find((item: any) => item?.id == pendingUuid)
    if (!row) return
    selectFirstRecordPendingRef.current = null
    handleOnRowClick(row, [pendingUuid])
  }, [allData, allDataObject, translatedColumns])

  function onButtonSecurityHandle(data: any) {
  }

 const bindPreviousAndNext=(currectIndex:any,forEvent:any,setData:string,parentTrigger:any="",currectPage:any)=>{
    if(currectPage!=paginationData?.page)
    {
    if(forEvent&&setData)
    {
      currectIndex=-1
      if(coursestable836b2?.length==0)
      {
        eventBus.emit(parentTrigger, { message: "no data" });
        return
      }
      if(forEvent=="next"&&coursestable836b2?.at((+currectIndex)+1))
      {
        const newIndex = (+currectIndex)+1;
        allState[setData](coursestable836b2?.at(newIndex))
        eventBus.emit(parentTrigger, { index: newIndex, data: coursestable836b2?.at(newIndex) ,currectPage:paginationData?.page});
        return newIndex
      }
      if(forEvent=="previous"&&((+currectIndex)-1)>=0&&coursestable836b2?.at((+currectIndex)-1))
      {
        const newIndex = (+currectIndex)-1;
        allState[setData](coursestable836b2?.at(newIndex))
        eventBus.emit(parentTrigger, { index: newIndex, data: coursestable836b2?.at(newIndex) ,currectPage:paginationData?.page});
        return newIndex
      } 
    }
    }else{
    if(forEvent&&setData)
    {
      if(coursestable836b2?.length==0)
      {
        eventBus.emit(parentTrigger, { message: "no data" });
        return
      }
      if(forEvent=="next"&&coursestable836b2?.at((+currectIndex)+1))
      {
        const newIndex = (+currectIndex)+1;
        allState[setData](coursestable836b2?.at(newIndex))
        eventBus.emit(parentTrigger, { index: newIndex, data: coursestable836b2?.at(newIndex) ,currectPage:paginationData?.page});
        return newIndex
      }
      if(forEvent=="previous"&&((+currectIndex)-1)>=0&&coursestable836b2?.at((+currectIndex)-1))
      {
        const newIndex = (+currectIndex)-1;
        allState[setData](coursestable836b2?.at(newIndex))
        eventBus.emit(parentTrigger, { index: newIndex, data: coursestable836b2?.at(newIndex) ,currectPage:paginationData?.page});
        return newIndex
      } 
    }
    }
    
  }
  //////
  ////
  if (coursestable836b2?.isHidden) {
    return <></>
  }
  // Process data to apply color indicators
  const processedData = Array.isArray(mockData) ? mockData.map((row: any) => {
    const processedRow = { ...row };

    defaultColumns.forEach((col: any) => {
      if (col.isColourIndicator === true && Array.isArray(col.colourIndicator) && col.colourIndicator.length > 0) {
        const cellValue = row[col.id];
        if (cellValue !== undefined && cellValue !== null) {
          const indicator = colurIndicator(col.colourIndicator, cellValue, col.ColourIndicatorType);
          if (indicator !== null) {
            processedRow[col.id] = indicator;
          }
        }
      }
    });

    return processedRow;
  }) : [];
  return(
    <div className='w-full h-full'>
            <div className=' w-full h-full flex flex-row border-2'>
            <Table
              className=" width-[100%]"
              data={processedData}
              columns={defaultColumns}
              primaryKey="id"
              edgePadding={true}
              disable={disable}
              selectedIds={coursestable836b2Props?.selectedIds}  
              onSelectionChange={setLockMode} 
              wordWrap={true}
              onRowClick={onButtonSecurityHandle}
            isRowclick={false}
            showPagination={true}
            pagination={{
              page:1,
              pageSize:10,
              pageSizeOptions:[5, 10, 20, 50, 100],
              total:processedData?.length ||1,
              onUpdate:(e:any)=>handleUpdate(e.page,e.pageSize)
            }}
            headerButtonsRenders={headerButtonsRenders()}
            headerText={headerText}
            headerPosition={headerPosition}
          />
          </div>
    </div>
  )
}


 








function Groupactivitygroup({lockedData={},setLockedData,tableData=[],setTableData,primaryTableData={}, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,paginationDetails,encryptionFlagPageData, nodeData, setNodeData,isFormOpen=false}:any){
  const [refresh, setRefresh] = React.useState<any>(false);
  const [isSecurityHandled, setIsSecurityHandled] = useState(true);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [globalState, setGlobalState] = React.useState<any>({});
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const code:any = "";
  let groupIndex:any = 0;
  const ruleData:any={};
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let idx = "";
  let item = "";
  const { isDark, isHighContrast, bgStyle, textStyle } = useTheme();
  const encryptionFlagComp: boolean = encryptionFlagPageData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagPageData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagPageData?.method;
  let encryptionFlagCompData :any ={
    "flag":encryptionFlagComp,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  };
  const [showFlag, setShowFlag] = React.useState<string>("");
  const securityData:any={};
  const prevRefreshRef = useRef(false);
  const handleOnloadCalledRef = useRef(false);
  const securityCheckPromiseRef = useRef<Promise<any> | null>(null);
  const [allowedComponent,setAllowedComponent]=useState<any>("");
  const toast=useInfoMsg();
  const confirmMsgFlag: boolean = false;
  const [allCode,setAllCode]=useState<any>("");
  const routes = useRouter();
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [ButtonGoRuleData,setButtonGoRuleData]=useState<any>({});
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});   
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});   
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});   
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});   
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});   
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});   
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});   
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});   
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});   
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});   
  const [sectiondividere05ad, setsectiondividere05ad]= React.useState<any>({});   
  const [sectiondividere05adProps, setsectiondividere05adProps]= React.useState<any>({});   
  const [upcomingdeadlinesa969e, setupcomingdeadlinesa969e]= React.useState<any>({});   
  const [upcomingdeadlinesa969eProps, setupcomingdeadlinesa969eProps]= React.useState<any>({});   
  const [recentactivity0a85d, setrecentactivity0a85d]= React.useState<any>({});   
  const [recentactivity0a85dProps, setrecentactivity0a85dProps]= React.useState<any>({});   
  const [announcementse2347, setannouncementse2347]= React.useState<any>({});   
  const [announcementse2347Props, setannouncementse2347Props]= React.useState<any>({});   
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});   
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});   
  //////////////
  const [open, setOpen] = React.useState(false);
    const {emp_v1, setemp_v1} = React.useState<any>({});   
  async function securityCheck() {

  }

  // Trigger value left over from a previous visit; it must not be re-applied on mount
  const stateEnableDisableTriggerRef = useRef(activitygroup4601eProps?.enableDisableTrigger);

  // Clear any enable/disable state left over from a previous visit (e.g. tab switch)
  useEffect(() => {
    setactivitygroup4601eProps((pre:any)=>({...pre, isDisabled:false, enableDisableTrigger:undefined}));
      // setsectiondividere05ad((pre:any)=>({...pre,isDisabled:null}));
      // setupcomingdeadlinesa969e((pre:any)=>({...pre,isDisabled:null}));
      // setrecentactivity0a85d((pre:any)=>({...pre,isDisabled:null}));
      // setannouncementse2347((pre:any)=>({...pre,isDisabled:null}));
  }, []);

  //////////Disable/Enable controls based on Events
  useEffect(() => {
  // Skip when no enable or disable action has happened yet (keeps the security readOnly settings),
  // or when the trigger is the stale one from a previous visit (e.g. tab switch)
  const trigger = activitygroup4601eProps?.enableDisableTrigger;
  if (trigger == null || trigger === stateEnableDisableTriggerRef.current) return;

  const disabled = activitygroup4601eProps?.isDisabled === true;
      setsectiondividere05ad((pre:any)=>({...pre,isDisabled:disabled}));
      setupcomingdeadlinesa969e((pre:any)=>({...pre,isDisabled:disabled}));
      setrecentactivity0a85d((pre:any)=>({...pre,isDisabled:disabled}));
      setannouncementse2347((pre:any)=>({...pre,isDisabled:disabled}));
},[activitygroup4601eProps?.isDisabled, activitygroup4601eProps?.enableDisableTrigger])

  async function subscreenCheck() {
  }


    const handleOnload=()=>{
  }
  const handleOnChange=async ()=>{

  }
  const handleOnClick= async (selectedItem:any, selectedIndex?: number)=>{

  }
  const activitygroup4601eRef = useRef<any>(null);
  const handleClearSearch = () => {
    activitygroup4601eRef.current?.setSearchParams();
    activitygroup4601eRef.current?.handleSearch({});
  };


  const renderBUttons=()=>{
    return (
      <></>
    )
  }
  return (
    <div 
      style={{          
        gridColumn: '1 / 25',
        gridRow: '437 / 610',
        display: 'grid',
        gridTemplateColumns: 'repeat(24, 1fr)',
        gridTemplateRows: 'repeat(auto-fill, minmax(4px, 1fr))',
        height: '100%',
        overflow: 'auto',
        gridAutoRows: '4px',
        columnGap: '0px',
        backgroundColor:'',
        backgroundImage:"url('')",
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: ''
      }}
      className={'flex flex-col overflow-auto rounded-md '}
       onClick={(e:any)=>{e.stopPropagation()
        handleOnClick({}, 0);
          setemp_v1((pre:any)=>({...pre,_selectedGroup_:"activitygroup"}))
        }}
    >
        {<Dividersectiondividere05ad   /* e05ad */checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />} 
        {<Listupcomingdeadlinesa969e   /* a969e */ lockedData={lockedData} setLockedData={setLockedData}  checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<TimeLinerecentactivity0a85d   /* 0a85d */ checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
        {<Listannouncementse2347   /* e2347 */ lockedData={lockedData} setLockedData={setLockedData}  checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} encryptionFlagCompData={encryptionFlagCompData} setIsProcessing={setIsProcessing} />}
    </div>
 )
}

 



function Dividersectiondividere05ad({encryptionFlagCompData,isDynamic,item,index,setIsProcessing}:any){
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});  
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});  
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});  
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});  
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});  
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});  
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});  
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});  
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});  
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});  
  const [sectiondividere05ad, setsectiondividere05ad]= React.useState<any>({});  
  const [upcomingdeadlinesa969e, setupcomingdeadlinesa969e]= React.useState<any>({});  
  const [recentactivity0a85d, setrecentactivity0a85d]= React.useState<any>({});  
  const [announcementse2347, setannouncementse2347]= React.useState<any>({});  
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});  
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});  
  //////////////

  const handleMapperValue=async()=>{
  }


  if (sectiondividere05ad?.isHidden) {
    return <></>
  }

return (
  <div className="" style={{gridColumn: '2 / 24',gridRow: '6 / 14', gap:'', height: '100%'}} >
<Divider
  className=""
  direction="horizontal"
  position="middle"
  color="#000"
  thickness={2}
/>
  </div>
  )
}

 



function Listupcomingdeadlinesa969e({lockedData,setLockedData,checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const [allCode,setAllCode]=useState<string>("");
  const prevRefreshRef = useRef<any>(false);
  const routes : AppRouterInstance = useRouter();
  const toast : Function =useInfoMsg();
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [sectiondividere05ad, setsectiondividere05ad]= React.useState<any>({});
  const [upcomingdeadlinesa969e, setupcomingdeadlinesa969e]= React.useState<any>({});
  const [recentactivity0a85d, setrecentactivity0a85d]= React.useState<any>({});
  const [announcementse2347, setannouncementse2347]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////
  let items=[
  {
    title: 'Human Resources',
    disabled: false,
    group: false
  },
  {
    title: 'Finance',
    disabled: false,
    group: false
  },
  {
    title: 'Engineering',
    disabled: false,
    group: false
  }
]
let dataItems = items
dataItems = items
const handleonItemClick=async(value:any)=>{
}


if (upcomingdeadlinesa969e?.isHidden) {
  return <></>;
}

if (upcomingdeadlinesa969e?.isDisabled) {
  dataItems = items.map((item:any) => ({ ...item, disabled: true }));
}

return (
  <div 
    style={{gridColumn: '2 / 24',gridRow: '20 / 54', gap:'', height: '100%', overflow: 'auto'}} >
    <List 
      className=""
      sortable={false}
      filterable={false}
      items={dataItems||[]}
      onItemClick={value => handleonItemClick(value?.title)}
      contentAlign='center'
    />
  </div>
  )
}

 //prod
function TimeLinerecentactivity0a85d({checkToAdd,setCheckToAdd,refetch,setRefetch,encryptionFlagCompData,setIsProcessing}:any){
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false ;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method
  
  const loadingMoreRef = useRef<boolean>(false);
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null)
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({})
  const [steps, setSteps] = useState<any[]>([]);
  const [dstKey, setDstKey] = useState<string>("");
  const [isInitialLoaded, setIsInitialLoaded] = useState<boolean>(false);
  let timelineData: any[] = [];
    /////////////
  //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [sectiondividere05ad, setsectiondividere05ad]= React.useState<any>({});
  const [upcomingdeadlinesa969e, setupcomingdeadlinesa969e]= React.useState<any>({});
  const [recentactivity0a85d, setrecentactivity0a85d]= React.useState<any>({});
  const [announcementse2347, setannouncementse2347]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////

const statusMap: Record<string, { icon: any; color: string }> = {
  "sucess": { icon: "", color: "#6ddf95" },
  "pending": { icon: "", color: "#e0e77e" },
  "failure": { icon: "", color: "#d65c5c" },
}
  const handleStepClick = async (step: Record<string, any>, index: number) => {
    console.log('Clicked step:', step, 'at index:', index)
  }
  const handleMapper = async () => {
  }

  const fetchPagination = async (key: string, page: number, count: number) => {
  }
  // Load more - only calls pagination (no orchestration)
  const loadMore = async () => {
    if (!hasMore || loadingMoreRef.current || !dstKey) return;
    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    const nextPage = currentPage + 1;
    setCurrentPage(nextPage);
    await fetchPagination(dstKey, nextPage, pageSize);
    setIsLoadingMore(false);
    loadingMoreRef.current = false;
  }

  // Preview mode: Initialize with sample data
  React.useEffect(() => {
    const statusKeys = Object.keys(statusMap);
    const sampleTitles = [
      "Project Kickoff", "Requirements Gathering", "Design Phase", "Architecture Review",
      "Sprint Planning", "Development Sprint 1", "Code Review 1", "Unit Testing",
      "Development Sprint 2", "Integration Setup", "API Development", "Database Migration",
      "Code Review 2", "Performance Testing", "Security Audit", "Bug Fixes Round 1",
      "Development Sprint 3", "UI/UX Review", "Accessibility Check", "Code Review 3",
      "Load Testing", "Bug Fixes Round 2", "Staging Deployment", "QA Testing",
      "User Acceptance Testing", "Documentation", "Release Candidate", "Pre-Production",
      "Production Deployment", "Post-Launch Review"
    ];
    const sampleData = Array.from({ length: 30 }, (_, i) => ({
      "name": sampleTitles[i],
      "trs_event_status": statusKeys[Math.floor(Math.random() * statusKeys.length)],
      "trs_created_date": new Date(2025, Math.floor(i / 28), (i % 28) + 1).toISOString().replace('T', ' ').slice(0, 23),
    }));
    setSteps(sampleData);
  }, []);

  return (
    <div className="" style={{gridColumn: '2 / 24',gridRow: '60 / 130', gap:'', height: '100%', overflow: 'hidden'}} >
      <TimeLine
        steps={steps}
        statusMap={statusMap}
        title={"name"}
        status={"trs_event_status"}
        date={"trs_created_date"}
        view={'vertical'}
        className={'h-full '}
        onStepClick={handleStepClick}
        onLoadMore={isInitialLoaded ? loadMore : undefined}
        isLoadingMore={isLoadingMore}
        hasMore={hasMore}
      />
    </div>
  )
}

 



function Listannouncementse2347({lockedData,setLockedData,checkToAdd,setCheckToAdd,encryptionFlagCompData,setIsProcessing}:any){
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  const [allCode,setAllCode]=useState<string>("");
  const prevRefreshRef = useRef<any>(false);
  const routes : AppRouterInstance = useRouter();
  const toast : Function =useInfoMsg();
  /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});
  const [sectiondividere05ad, setsectiondividere05ad]= React.useState<any>({});
  const [upcomingdeadlinesa969e, setupcomingdeadlinesa969e]= React.useState<any>({});
  const [recentactivity0a85d, setrecentactivity0a85d]= React.useState<any>({});
  const [announcementse2347, setannouncementse2347]= React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});
  //////////////
  let items=[
  {
    title: 'Human Resources',
    disabled: false,
    group: false
  },
  {
    title: 'Finance',
    disabled: false,
    group: false
  },
  {
    title: 'Engineering',
    disabled: false,
    group: false
  }
]
let dataItems = items
dataItems = items
const handleonItemClick=async(value:any)=>{
}


if (announcementse2347?.isHidden) {
  return <></>;
}

if (announcementse2347?.isDisabled) {
  dataItems = items.map((item:any) => ({ ...item, disabled: true }));
}

return (
  <div 
    style={{gridColumn: '2 / 24',gridRow: '136 / 170', gap:'', height: '100%', overflow: 'auto'}} >
    <List 
      className=""
      sortable={false}
      filterable={false}
      items={dataItems||[]}
      onItemClick={value => handleonItemClick(value?.title)}
      contentAlign='center'
    />
  </div>
  )
}

 








function Groupquickactions({lockedData={},setLockedData,tableData=[],setTableData,primaryTableData={}, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,paginationDetails,encryptionFlagPageData, nodeData, setNodeData,isFormOpen=false}:any){
  const [refresh, setRefresh] = React.useState<any>(false);
  const [isSecurityHandled, setIsSecurityHandled] = useState(true);
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [globalState, setGlobalState] = React.useState<any>({});
  const [accessProfile, setAccessProfile] = React.useState<any>({});
  const code:any = "";
  let groupIndex:any = 0;
  const ruleData:any={};
  const [validate, setValidate] = React.useState<boolean>(false);
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  let idx = "";
  let item = "";
  const { isDark, isHighContrast, bgStyle, textStyle } = useTheme();
  const encryptionFlagComp: boolean = encryptionFlagPageData?.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagPageData?.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagPageData?.method;
  let encryptionFlagCompData :any ={
    "flag":encryptionFlagComp,
    "dpd":encryptionDpd,
    "method":encryptionMethod
  };
  const [showFlag, setShowFlag] = React.useState<string>("");
  const securityData:any={};
  const prevRefreshRef = useRef(false);
  const handleOnloadCalledRef = useRef(false);
  const securityCheckPromiseRef = useRef<Promise<any> | null>(null);
  const [allowedComponent,setAllowedComponent]=useState<any>("");
  const toast=useInfoMsg();
  const confirmMsgFlag: boolean = false;
  const [allCode,setAllCode]=useState<any>("");
  const routes = useRouter();
  const [showProfileAsModalOpen, setShowProfileAsModalOpen] = React.useState(false);
  const [showElementAsPopupOpen, setShowElementAsPopupOpen] = React.useState(false);
  const [ButtonGoRuleData,setButtonGoRuleData]=useState<any>({});
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
 /////////////
   //another screen
  const [headergroup08b83, setheadergroup08b83]= React.useState<any>({});   
  const [headergroup08b83Props, setheadergroup08b83Props]= React.useState<any>({});   
  const [kpigroup83653, setkpigroup83653]= React.useState<any>({});   
  const [kpigroup83653Props, setkpigroup83653Props]= React.useState<any>({});   
  const [chartsgroup13401, setchartsgroup13401]= React.useState<any>({});   
  const [chartsgroup13401Props, setchartsgroup13401Props]= React.useState<any>({});   
  const [coursestable836b2, setcoursestable836b2]= React.useState<any>({});   
  const [coursestable836b2Props, setcoursestable836b2Props]= React.useState<any>({});   
  const [activitygroup4601e, setactivitygroup4601e]= React.useState<any>({});   
  const [activitygroup4601eProps, setactivitygroup4601eProps]= React.useState<any>({});   
  const [quickactions78d4f, setquickactions78d4f]= React.useState<any>({});   
  const [quickactions78d4fProps, setquickactions78d4fProps]= React.useState<any>({});   
  const [viewtimetableb19bc, setviewtimetableb19bc]= React.useState<any>({});   
  const [viewtimetableb19bcProps, setviewtimetableb19bcProps]= React.useState<any>({});   
  const [submitassignment1c81d, setsubmitassignment1c81d]= React.useState<any>({});   
  const [submitassignment1c81dProps, setsubmitassignment1c81dProps]= React.useState<any>({});   
  const [downloadreportcard8843c, setdownloadreportcard8843c]= React.useState<any>({});   
  const [downloadreportcard8843cProps, setdownloadreportcard8843cProps]= React.useState<any>({});   
  const [contactadvisor84c01, setcontactadvisor84c01]= React.useState<any>({});   
  const [contactadvisor84c01Props, setcontactadvisor84c01Props]= React.useState<any>({});   
  //////////////
  const [open, setOpen] = React.useState(false);
    const {emp_v1, setemp_v1} = React.useState<any>({});   
  async function securityCheck() {

  }

  // Trigger value left over from a previous visit; it must not be re-applied on mount
  const stateEnableDisableTriggerRef = useRef(quickactions78d4fProps?.enableDisableTrigger);

  // Clear any enable/disable state left over from a previous visit (e.g. tab switch)
  useEffect(() => {
    setquickactions78d4fProps((pre:any)=>({...pre, isDisabled:false, enableDisableTrigger:undefined}));
      // setviewtimetableb19bc((pre:any)=>({...pre,isDisabled:null}));
      // setsubmitassignment1c81d((pre:any)=>({...pre,isDisabled:null}));
      // setdownloadreportcard8843c((pre:any)=>({...pre,isDisabled:null}));
      // setcontactadvisor84c01((pre:any)=>({...pre,isDisabled:null}));
  }, []);

  //////////Disable/Enable controls based on Events
  useEffect(() => {
  // Skip when no enable or disable action has happened yet (keeps the security readOnly settings),
  // or when the trigger is the stale one from a previous visit (e.g. tab switch)
  const trigger = quickactions78d4fProps?.enableDisableTrigger;
  if (trigger == null || trigger === stateEnableDisableTriggerRef.current) return;

  const disabled = quickactions78d4fProps?.isDisabled === true;
      setviewtimetableb19bc((pre:any)=>({...pre,isDisabled:disabled}));
      setsubmitassignment1c81d((pre:any)=>({...pre,isDisabled:disabled}));
      setdownloadreportcard8843c((pre:any)=>({...pre,isDisabled:disabled}));
      setcontactadvisor84c01((pre:any)=>({...pre,isDisabled:disabled}));
},[quickactions78d4fProps?.isDisabled, quickactions78d4fProps?.enableDisableTrigger])

  async function subscreenCheck() {
  }


    const handleOnload=()=>{
  }
  const handleOnChange=async ()=>{

  }
  const handleOnClick= async (selectedItem:any, selectedIndex?: number)=>{

  }
  const quickactions78d4fRef = useRef<any>(null);
  const handleClearSearch = () => {
    quickactions78d4fRef.current?.setSearchParams();
    quickactions78d4fRef.current?.handleSearch({});
  };


  const renderBUttons=()=>{
    return (
      <></>
    )
  }
  return (
    <div 
      style={{          
        gridColumn: '1 / 25',
        gridRow: '614 / 637',
        display: 'grid',
        gridTemplateColumns: 'repeat(24, 1fr)',
        gridTemplateRows: 'repeat(auto-fill, minmax(4px, 1fr))',
        height: '100%',
        overflow: 'auto',
        gridAutoRows: '4px',
        columnGap: '0px',
        backgroundColor:'',
        backgroundImage:"url('')",
        backgroundPosition: '',
        backgroundSize: '',
        backgroundRepeat: '',
        backgroundAttachment: '',
        backgroundClip: '',
        backgroundBlendMode: ''
      }}
      className={'flex flex-col overflow-auto rounded-md '}
       onClick={(e:any)=>{e.stopPropagation()
        handleOnClick({}, 0);
          setemp_v1((pre:any)=>({...pre,_selectedGroup_:"quickactions"}))
        }}
    >
        {            <Buttonviewtimetableb19bc tableData={tableData} setTableData={setTableData} lockedData={lockedData} setLockedData={setLockedData} primaryTableData={primaryTableData} setPrimaryTableData={setPrimaryTableData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData}  setIsProcessing={setIsProcessing}/>}            
        {            <Buttonsubmitassignment1c81d tableData={tableData} setTableData={setTableData} lockedData={lockedData} setLockedData={setLockedData} primaryTableData={primaryTableData} setPrimaryTableData={setPrimaryTableData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData}  setIsProcessing={setIsProcessing}/>}            
        {            <Buttondownloadreportcard8843c tableData={tableData} setTableData={setTableData} lockedData={lockedData} setLockedData={setLockedData} primaryTableData={primaryTableData} setPrimaryTableData={setPrimaryTableData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData}  setIsProcessing={setIsProcessing}/>}            
        {            <Buttoncontactadvisor84c01 tableData={tableData} setTableData={setTableData} lockedData={lockedData} setLockedData={setLockedData} primaryTableData={primaryTableData} setPrimaryTableData={setPrimaryTableData} checkToAdd={checkToAdd} setCheckToAdd={setCheckToAdd} refetch={refetch} setRefetch={setRefetch} encryptionFlagCompData={encryptionFlagCompData}  setIsProcessing={setIsProcessing}/>}            
    </div>
 )
}

 







    

function objectToQueryString(obj: any) {
}
 

function Buttonviewtimetableb19bc({ lockedData,setLockedData,primaryTableData, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,encryptionFlagCompData}: { lockedData:any,setLockedData:any,checkToAdd:any,setCheckToAdd:any,refetch:any,setRefetch:any,primaryTableData:any,setPrimaryTableData:any,encryptionFlagCompData:any,}){
  const [globalState, setGlobalState] = React.useState<any>({});
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [currentToken, setCurrentToken ] = React.useState<any>({});
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [eventEmitterData, setEventEmitterData] = React.useState<any>(null);
  let code:string = "";
  let rule:string = "";
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [paginationData, setPaginationData] = React.useState({
    page: 0,
    pageSize: 0,
    total: 0,
  })
  const validationResolverRef = useRef<((value: any) => void) | null>(null);
  const savedData=useRef<Record<string, any>>({})
  const validateRef = useRef<any>(null);
  const keyset:any=i18n.keyset("language");
  const confirmMsgFlag: boolean = false; 
  const toast : Function = useInfoMsg();
  let dfKey: string | any;
  const [showFlag, setShowFlag] = React.useState<boolean>(true);
  const lockMode:any = lockedData?.lockMode;
  const [loading, setLoading] = useState<boolean>(false);
  const routes : AppRouterInstance = useRouter();
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  let actionLockData :any = {"lockMode":"","name":"","ttl":""}
  const [gridPosition, setGridPosition] = useState<any>({ gridColumn: '1 / 3', gridRow: '1 / 12' });
  const [hiddenModalForTrigger, setHiddenModalForTrigger] = React.useState<boolean>(false);  
  //showComponentAsPopup || showArtifactAsModal
  const [assetDataReady, setAssetDataReady] = React.useState<boolean>(false); 
 /////////////
   //another screen

  const [headergroup08b83, setheadergroup08b83] = React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props] = React.useState<any>({});
  const [kpigroup83653, setkpigroup83653] = React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props] = React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401] = React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props] = React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2] = React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props] = React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e] = React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps] = React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f] = React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps] = React.useState<any>({});
  const [viewtimetableb19bc, setviewtimetableb19bc] = React.useState<any>({});
  const [submitassignment1c81d, setsubmitassignment1c81d] = React.useState<any>({});
  const [downloadreportcard8843c, setdownloadreportcard8843c] = React.useState<any>({});
  const [contactadvisor84c01, setcontactadvisor84c01] = React.useState<any>({});
  //////////////
  // DocumentUploader marks new files uploadPending = true; after upload it is set to false and the key kept in file.uploadedKey
  // so every button sharing the file reuses the key instead of uploading again.
  const getUploadedKey = (files: any[]) =>
    files.length && files.every((f: any) => f?.uploadPending === false && f?.uploadedKey !== undefined) ? files[0].uploadedKey : undefined;
  const markUploaded = (files: any[], key: any) => files.forEach((f: any) => { if (f) { f.uploadPending = false; f.uploadedKey = key; } });
  const pendingAutoSearch = useRef(false);
  const preloadDone = useRef(false);
  // keep update group state in ref to access latest state value
  const quickactions78d4fRef = useRef(quickactions78d4f);
  useEffect(() => {
    quickactions78d4fRef.current = quickactions78d4f;
    if (!pendingAutoSearch.current) return;
      pendingAutoSearch.current = false;
      handleClick(false);
  }, [quickactions78d4f]);
  
  //group props in ref to access latest props value
  const quickactions78d4fPropsRef = useRef(quickactions78d4fProps);
  useEffect(() => {
    quickactions78d4fPropsRef.current = quickactions78d4fProps;
  }, [quickactions78d4fProps]);

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  let customCode:any;
  const handleCustomCode=async () => {
    if (code != '') {
      let codeStates: any = {};
        codeStates['headergroup'] = headergroup08b83,
        codeStates['setheadergroup'] = setheadergroup08b83,
        codeStates['headergroup08b83'] = headergroup08b83Props,
        codeStates['setheadergroup08b83'] = setheadergroup08b83Props,
        codeStates['kpigroup'] = kpigroup83653,
        codeStates['setkpigroup'] = setkpigroup83653,
        codeStates['kpigroup83653'] = kpigroup83653Props,
        codeStates['setkpigroup83653'] = setkpigroup83653Props,
        codeStates['chartsgroup'] = chartsgroup13401,
        codeStates['setchartsgroup'] = setchartsgroup13401,
        codeStates['chartsgroup13401'] = chartsgroup13401Props,
        codeStates['setchartsgroup13401'] = setchartsgroup13401Props,
        codeStates['coursestable'] = coursestable836b2,
        codeStates['setcoursestable'] = setcoursestable836b2,
        codeStates['coursestable836b2'] = coursestable836b2Props,
        codeStates['setcoursestable836b2'] = setcoursestable836b2Props,
        codeStates['activitygroup'] = activitygroup4601e,
        codeStates['setactivitygroup'] = setactivitygroup4601e,
        codeStates['activitygroup4601e'] = activitygroup4601eProps,
        codeStates['setactivitygroup4601e'] = setactivitygroup4601eProps,
        codeStates['quickactions'] = quickactions78d4f,
        codeStates['setquickactions'] = setquickactions78d4f,
        codeStates['quickactions78d4f'] = quickactions78d4fProps,
        codeStates['setquickactions78d4f'] = setquickactions78d4fProps,
        codeStates['viewtimetable'] = viewtimetableb19bc,
        codeStates['setviewtimetable'] = setviewtimetableb19bc,
        codeStates['submitassignment'] = submitassignment1c81d,
        codeStates['setsubmitassignment'] = setsubmitassignment1c81d,
        codeStates['downloadreportcard'] = downloadreportcard8843c,
        codeStates['setdownloadreportcard'] = setdownloadreportcard8843c,
        codeStates['contactadvisor'] = contactadvisor84c01,
        codeStates['setcontactadvisor'] = setcontactadvisor84c01,
      codeStates['response']  = savedData.current;
      customCode = codeExecution(code,codeStates);
      return customCode;
    }
  }
  const {emp_v1, setemp_v1} = React.useState<any>({});
  const handleMapper=async (data?:any) => {
    try{     
      data = {...quickactions78d4fRef.current,...data};
      let parentRowSpan = 23;
      if(rule?.nodes?.length > 0){
        let schemaFlag:any = evaluateDecisionTable(rule?.nodes,{},{...decodedTokenObj,session:decodedTokenObj,...data,...memoryVariables});
      // schemaFlag =schemaFlag.output;
      let order:number = Number(schemaFlag.order);

      // Update grid position based on order number
      if (order && typeof order === 'number') {
        const position:any = getGridPositionFromOrder(order,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      } else if( "start" in schemaFlag && "end" in schemaFlag)
      {
        const position : any = getGridPositionFromOrder(schemaFlag,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      }
      else{
        setStyleSate({ pointerEvents: 'auto'})
      } 

      if (schemaFlag.output !== "true") {
        setShowFlag(false);
      }else{
        setShowFlag(true)
      }
    }else if(quickactions78d4fProps?.isHaveRule==true){
      if("viewtimetable" in quickactions78d4fProps?.dynamicActionRule){
        setShowFlag(true)
        setStyleSate({...getGridPositionFromOrder(quickactions78d4fProps?.dynamicActionRule?.viewtimetable,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }
      else
      {
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});   
      }
    }
    else {
      if("viewtimetable" in emp_v1?.quickactions && emp_v1?.quickactions["viewtimetable"]?.itsHaveArtifact== true)
      {
        setShowFlag(emp_v1?.quickactions["viewtimetable"]?.show||false)
        setStyleSate({...getGridPositionFromOrder(emp_v1?.quickactions?.viewtimetable?.order,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }else{
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});
      }
    }
    }catch(err){
      console.log(err)
    }
  }


  function SourceIdFilter(eventProperty:any,matchingSequence?:string){
    let ans : any[] = [];
    let id : string = "";
    if(eventProperty.name=='saveHandler' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    if(eventProperty.name=='eventEmitter' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    for(let i=0;i<eventProperty?.children?.length;i++)
    {
      let temp:any=SourceIdFilter(eventProperty?.children[i],matchingSequence)
      if(temp.length)
      {
        ans.push(eventProperty?.children[i].id);
        id=id+"|"+eventProperty?.children[i].id;
        ans.push(...temp);
      }
    }
    return ans;
  }

  const handleClick=async(showModal: boolean = true)=>{
  }
  const handleAssetPageReady = () => {
    setAssetDataReady(true);
    setIsProcessing(false);
  }
  let itsHaveSaveSessionData:any= false

    useEffect(() => {
    let forGetFormDataPointedData = {
      };
      handleMapper(forGetFormDataPointedData);

  }, [emp_v1?.quickactions?.viewtimetable,quickactions78d4fProps?.dynamicActionRule?.viewtimetable,])

  
  if (viewtimetableb19bc?.isHidden) {
    return <></>
  }

  return (
    <div
      style={{gridColumn: '2 / 6',gridRow: '6 / 20', gap:'', height: '100%', overflow: 'auto'}} 
 >
        {showFlag && <Button 
          ref={buttonRef}
          className=""
          onClick={handleClick}
          view='action'
          disabled= {viewtimetableb19bc?.isDisabled ? true : false}
          pin='circle-circle'
          contentAlign={"center"}
        >
          {keyset("View Timetable")}
        </Button>}
      </div>
    
  )
}



 







    

function objectToQueryString(obj: any) {
}
 

function Buttonsubmitassignment1c81d({ lockedData,setLockedData,primaryTableData, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,encryptionFlagCompData}: { lockedData:any,setLockedData:any,checkToAdd:any,setCheckToAdd:any,refetch:any,setRefetch:any,primaryTableData:any,setPrimaryTableData:any,encryptionFlagCompData:any,}){
  const [globalState, setGlobalState] = React.useState<any>({});
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [currentToken, setCurrentToken ] = React.useState<any>({});
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [eventEmitterData, setEventEmitterData] = React.useState<any>(null);
  let code:string = "";
  let rule:string = "";
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [paginationData, setPaginationData] = React.useState({
    page: 0,
    pageSize: 0,
    total: 0,
  })
  const validationResolverRef = useRef<((value: any) => void) | null>(null);
  const savedData=useRef<Record<string, any>>({})
  const validateRef = useRef<any>(null);
  const keyset:any=i18n.keyset("language");
  const confirmMsgFlag: boolean = false; 
  const toast : Function = useInfoMsg();
  let dfKey: string | any;
  const [showFlag, setShowFlag] = React.useState<boolean>(true);
  const lockMode:any = lockedData?.lockMode;
  const [loading, setLoading] = useState<boolean>(false);
  const routes : AppRouterInstance = useRouter();
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  let actionLockData :any = {"lockMode":"","name":"","ttl":""}
  const [gridPosition, setGridPosition] = useState<any>({ gridColumn: '1 / 3', gridRow: '1 / 12' });
  const [hiddenModalForTrigger, setHiddenModalForTrigger] = React.useState<boolean>(false);  
  //showComponentAsPopup || showArtifactAsModal
  const [assetDataReady, setAssetDataReady] = React.useState<boolean>(false); 
 /////////////
   //another screen

  const [headergroup08b83, setheadergroup08b83] = React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props] = React.useState<any>({});
  const [kpigroup83653, setkpigroup83653] = React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props] = React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401] = React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props] = React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2] = React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props] = React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e] = React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps] = React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f] = React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps] = React.useState<any>({});
  const [viewtimetableb19bc, setviewtimetableb19bc] = React.useState<any>({});
  const [submitassignment1c81d, setsubmitassignment1c81d] = React.useState<any>({});
  const [downloadreportcard8843c, setdownloadreportcard8843c] = React.useState<any>({});
  const [contactadvisor84c01, setcontactadvisor84c01] = React.useState<any>({});
  //////////////
  // DocumentUploader marks new files uploadPending = true; after upload it is set to false and the key kept in file.uploadedKey
  // so every button sharing the file reuses the key instead of uploading again.
  const getUploadedKey = (files: any[]) =>
    files.length && files.every((f: any) => f?.uploadPending === false && f?.uploadedKey !== undefined) ? files[0].uploadedKey : undefined;
  const markUploaded = (files: any[], key: any) => files.forEach((f: any) => { if (f) { f.uploadPending = false; f.uploadedKey = key; } });
  const pendingAutoSearch = useRef(false);
  const preloadDone = useRef(false);
  // keep update group state in ref to access latest state value
  const quickactions78d4fRef = useRef(quickactions78d4f);
  useEffect(() => {
    quickactions78d4fRef.current = quickactions78d4f;
    if (!pendingAutoSearch.current) return;
      pendingAutoSearch.current = false;
      handleClick(false);
  }, [quickactions78d4f]);
  
  //group props in ref to access latest props value
  const quickactions78d4fPropsRef = useRef(quickactions78d4fProps);
  useEffect(() => {
    quickactions78d4fPropsRef.current = quickactions78d4fProps;
  }, [quickactions78d4fProps]);

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  let customCode:any;
  const handleCustomCode=async () => {
    if (code != '') {
      let codeStates: any = {};
        codeStates['headergroup'] = headergroup08b83,
        codeStates['setheadergroup'] = setheadergroup08b83,
        codeStates['headergroup08b83'] = headergroup08b83Props,
        codeStates['setheadergroup08b83'] = setheadergroup08b83Props,
        codeStates['kpigroup'] = kpigroup83653,
        codeStates['setkpigroup'] = setkpigroup83653,
        codeStates['kpigroup83653'] = kpigroup83653Props,
        codeStates['setkpigroup83653'] = setkpigroup83653Props,
        codeStates['chartsgroup'] = chartsgroup13401,
        codeStates['setchartsgroup'] = setchartsgroup13401,
        codeStates['chartsgroup13401'] = chartsgroup13401Props,
        codeStates['setchartsgroup13401'] = setchartsgroup13401Props,
        codeStates['coursestable'] = coursestable836b2,
        codeStates['setcoursestable'] = setcoursestable836b2,
        codeStates['coursestable836b2'] = coursestable836b2Props,
        codeStates['setcoursestable836b2'] = setcoursestable836b2Props,
        codeStates['activitygroup'] = activitygroup4601e,
        codeStates['setactivitygroup'] = setactivitygroup4601e,
        codeStates['activitygroup4601e'] = activitygroup4601eProps,
        codeStates['setactivitygroup4601e'] = setactivitygroup4601eProps,
        codeStates['quickactions'] = quickactions78d4f,
        codeStates['setquickactions'] = setquickactions78d4f,
        codeStates['quickactions78d4f'] = quickactions78d4fProps,
        codeStates['setquickactions78d4f'] = setquickactions78d4fProps,
        codeStates['viewtimetable'] = viewtimetableb19bc,
        codeStates['setviewtimetable'] = setviewtimetableb19bc,
        codeStates['submitassignment'] = submitassignment1c81d,
        codeStates['setsubmitassignment'] = setsubmitassignment1c81d,
        codeStates['downloadreportcard'] = downloadreportcard8843c,
        codeStates['setdownloadreportcard'] = setdownloadreportcard8843c,
        codeStates['contactadvisor'] = contactadvisor84c01,
        codeStates['setcontactadvisor'] = setcontactadvisor84c01,
      codeStates['response']  = savedData.current;
      customCode = codeExecution(code,codeStates);
      return customCode;
    }
  }
  const {emp_v1, setemp_v1} = React.useState<any>({});
  const handleMapper=async (data?:any) => {
    try{     
      data = {...quickactions78d4fRef.current,...data};
      let parentRowSpan = 23;
      if(rule?.nodes?.length > 0){
        let schemaFlag:any = evaluateDecisionTable(rule?.nodes,{},{...decodedTokenObj,session:decodedTokenObj,...data,...memoryVariables});
      // schemaFlag =schemaFlag.output;
      let order:number = Number(schemaFlag.order);

      // Update grid position based on order number
      if (order && typeof order === 'number') {
        const position:any = getGridPositionFromOrder(order,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      } else if( "start" in schemaFlag && "end" in schemaFlag)
      {
        const position : any = getGridPositionFromOrder(schemaFlag,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      }
      else{
        setStyleSate({ pointerEvents: 'auto'})
      } 

      if (schemaFlag.output !== "true") {
        setShowFlag(false);
      }else{
        setShowFlag(true)
      }
    }else if(quickactions78d4fProps?.isHaveRule==true){
      if("submitassignment" in quickactions78d4fProps?.dynamicActionRule){
        setShowFlag(true)
        setStyleSate({...getGridPositionFromOrder(quickactions78d4fProps?.dynamicActionRule?.submitassignment,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }
      else
      {
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});   
      }
    }
    else {
      if("submitassignment" in emp_v1?.quickactions && emp_v1?.quickactions["submitassignment"]?.itsHaveArtifact== true)
      {
        setShowFlag(emp_v1?.quickactions["submitassignment"]?.show||false)
        setStyleSate({...getGridPositionFromOrder(emp_v1?.quickactions?.submitassignment?.order,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }else{
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});
      }
    }
    }catch(err){
      console.log(err)
    }
  }


  function SourceIdFilter(eventProperty:any,matchingSequence?:string){
    let ans : any[] = [];
    let id : string = "";
    if(eventProperty.name=='saveHandler' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    if(eventProperty.name=='eventEmitter' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    for(let i=0;i<eventProperty?.children?.length;i++)
    {
      let temp:any=SourceIdFilter(eventProperty?.children[i],matchingSequence)
      if(temp.length)
      {
        ans.push(eventProperty?.children[i].id);
        id=id+"|"+eventProperty?.children[i].id;
        ans.push(...temp);
      }
    }
    return ans;
  }

  const handleClick=async(showModal: boolean = true)=>{
  }
  const handleAssetPageReady = () => {
    setAssetDataReady(true);
    setIsProcessing(false);
  }
  let itsHaveSaveSessionData:any= false

    useEffect(() => {
    let forGetFormDataPointedData = {
      };
      handleMapper(forGetFormDataPointedData);

  }, [emp_v1?.quickactions?.submitassignment,quickactions78d4fProps?.dynamicActionRule?.submitassignment,])

  
  if (submitassignment1c81d?.isHidden) {
    return <></>
  }

  return (
    <div
      style={{gridColumn: '7 / 11',gridRow: '6 / 20', gap:'', height: '100%', overflow: 'auto'}} 
 >
        {showFlag && <Button 
          ref={buttonRef}
          className=""
          onClick={handleClick}
          view='action'
          disabled= {submitassignment1c81d?.isDisabled ? true : false}
          pin='circle-circle'
          contentAlign={"center"}
        >
          {keyset("Submit Assignment")}
        </Button>}
      </div>
    
  )
}



 







    

function objectToQueryString(obj: any) {
}
 

function Buttondownloadreportcard8843c({ lockedData,setLockedData,primaryTableData, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,encryptionFlagCompData}: { lockedData:any,setLockedData:any,checkToAdd:any,setCheckToAdd:any,refetch:any,setRefetch:any,primaryTableData:any,setPrimaryTableData:any,encryptionFlagCompData:any,}){
  const [globalState, setGlobalState] = React.useState<any>({});
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [currentToken, setCurrentToken ] = React.useState<any>({});
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [eventEmitterData, setEventEmitterData] = React.useState<any>(null);
  let code:string = "";
  let rule:string = "";
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [paginationData, setPaginationData] = React.useState({
    page: 0,
    pageSize: 0,
    total: 0,
  })
  const validationResolverRef = useRef<((value: any) => void) | null>(null);
  const savedData=useRef<Record<string, any>>({})
  const validateRef = useRef<any>(null);
  const keyset:any=i18n.keyset("language");
  const confirmMsgFlag: boolean = false; 
  const toast : Function = useInfoMsg();
  let dfKey: string | any;
  const [showFlag, setShowFlag] = React.useState<boolean>(true);
  const lockMode:any = lockedData?.lockMode;
  const [loading, setLoading] = useState<boolean>(false);
  const routes : AppRouterInstance = useRouter();
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  let actionLockData :any = {"lockMode":"","name":"","ttl":""}
  const [gridPosition, setGridPosition] = useState<any>({ gridColumn: '1 / 3', gridRow: '1 / 12' });
  const [hiddenModalForTrigger, setHiddenModalForTrigger] = React.useState<boolean>(false);  
  //showComponentAsPopup || showArtifactAsModal
  const [assetDataReady, setAssetDataReady] = React.useState<boolean>(false); 
 /////////////
   //another screen

  const [headergroup08b83, setheadergroup08b83] = React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props] = React.useState<any>({});
  const [kpigroup83653, setkpigroup83653] = React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props] = React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401] = React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props] = React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2] = React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props] = React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e] = React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps] = React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f] = React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps] = React.useState<any>({});
  const [viewtimetableb19bc, setviewtimetableb19bc] = React.useState<any>({});
  const [submitassignment1c81d, setsubmitassignment1c81d] = React.useState<any>({});
  const [downloadreportcard8843c, setdownloadreportcard8843c] = React.useState<any>({});
  const [contactadvisor84c01, setcontactadvisor84c01] = React.useState<any>({});
  //////////////
  // DocumentUploader marks new files uploadPending = true; after upload it is set to false and the key kept in file.uploadedKey
  // so every button sharing the file reuses the key instead of uploading again.
  const getUploadedKey = (files: any[]) =>
    files.length && files.every((f: any) => f?.uploadPending === false && f?.uploadedKey !== undefined) ? files[0].uploadedKey : undefined;
  const markUploaded = (files: any[], key: any) => files.forEach((f: any) => { if (f) { f.uploadPending = false; f.uploadedKey = key; } });
  const pendingAutoSearch = useRef(false);
  const preloadDone = useRef(false);
  // keep update group state in ref to access latest state value
  const quickactions78d4fRef = useRef(quickactions78d4f);
  useEffect(() => {
    quickactions78d4fRef.current = quickactions78d4f;
    if (!pendingAutoSearch.current) return;
      pendingAutoSearch.current = false;
      handleClick(false);
  }, [quickactions78d4f]);
  
  //group props in ref to access latest props value
  const quickactions78d4fPropsRef = useRef(quickactions78d4fProps);
  useEffect(() => {
    quickactions78d4fPropsRef.current = quickactions78d4fProps;
  }, [quickactions78d4fProps]);

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  let customCode:any;
  const handleCustomCode=async () => {
    if (code != '') {
      let codeStates: any = {};
        codeStates['headergroup'] = headergroup08b83,
        codeStates['setheadergroup'] = setheadergroup08b83,
        codeStates['headergroup08b83'] = headergroup08b83Props,
        codeStates['setheadergroup08b83'] = setheadergroup08b83Props,
        codeStates['kpigroup'] = kpigroup83653,
        codeStates['setkpigroup'] = setkpigroup83653,
        codeStates['kpigroup83653'] = kpigroup83653Props,
        codeStates['setkpigroup83653'] = setkpigroup83653Props,
        codeStates['chartsgroup'] = chartsgroup13401,
        codeStates['setchartsgroup'] = setchartsgroup13401,
        codeStates['chartsgroup13401'] = chartsgroup13401Props,
        codeStates['setchartsgroup13401'] = setchartsgroup13401Props,
        codeStates['coursestable'] = coursestable836b2,
        codeStates['setcoursestable'] = setcoursestable836b2,
        codeStates['coursestable836b2'] = coursestable836b2Props,
        codeStates['setcoursestable836b2'] = setcoursestable836b2Props,
        codeStates['activitygroup'] = activitygroup4601e,
        codeStates['setactivitygroup'] = setactivitygroup4601e,
        codeStates['activitygroup4601e'] = activitygroup4601eProps,
        codeStates['setactivitygroup4601e'] = setactivitygroup4601eProps,
        codeStates['quickactions'] = quickactions78d4f,
        codeStates['setquickactions'] = setquickactions78d4f,
        codeStates['quickactions78d4f'] = quickactions78d4fProps,
        codeStates['setquickactions78d4f'] = setquickactions78d4fProps,
        codeStates['viewtimetable'] = viewtimetableb19bc,
        codeStates['setviewtimetable'] = setviewtimetableb19bc,
        codeStates['submitassignment'] = submitassignment1c81d,
        codeStates['setsubmitassignment'] = setsubmitassignment1c81d,
        codeStates['downloadreportcard'] = downloadreportcard8843c,
        codeStates['setdownloadreportcard'] = setdownloadreportcard8843c,
        codeStates['contactadvisor'] = contactadvisor84c01,
        codeStates['setcontactadvisor'] = setcontactadvisor84c01,
      codeStates['response']  = savedData.current;
      customCode = codeExecution(code,codeStates);
      return customCode;
    }
  }
  const {emp_v1, setemp_v1} = React.useState<any>({});
  const handleMapper=async (data?:any) => {
    try{     
      data = {...quickactions78d4fRef.current,...data};
      let parentRowSpan = 23;
      if(rule?.nodes?.length > 0){
        let schemaFlag:any = evaluateDecisionTable(rule?.nodes,{},{...decodedTokenObj,session:decodedTokenObj,...data,...memoryVariables});
      // schemaFlag =schemaFlag.output;
      let order:number = Number(schemaFlag.order);

      // Update grid position based on order number
      if (order && typeof order === 'number') {
        const position:any = getGridPositionFromOrder(order,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      } else if( "start" in schemaFlag && "end" in schemaFlag)
      {
        const position : any = getGridPositionFromOrder(schemaFlag,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      }
      else{
        setStyleSate({ pointerEvents: 'auto'})
      } 

      if (schemaFlag.output !== "true") {
        setShowFlag(false);
      }else{
        setShowFlag(true)
      }
    }else if(quickactions78d4fProps?.isHaveRule==true){
      if("downloadreportcard" in quickactions78d4fProps?.dynamicActionRule){
        setShowFlag(true)
        setStyleSate({...getGridPositionFromOrder(quickactions78d4fProps?.dynamicActionRule?.downloadreportcard,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }
      else
      {
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});   
      }
    }
    else {
      if("downloadreportcard" in emp_v1?.quickactions && emp_v1?.quickactions["downloadreportcard"]?.itsHaveArtifact== true)
      {
        setShowFlag(emp_v1?.quickactions["downloadreportcard"]?.show||false)
        setStyleSate({...getGridPositionFromOrder(emp_v1?.quickactions?.downloadreportcard?.order,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }else{
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});
      }
    }
    }catch(err){
      console.log(err)
    }
  }


  function SourceIdFilter(eventProperty:any,matchingSequence?:string){
    let ans : any[] = [];
    let id : string = "";
    if(eventProperty.name=='saveHandler' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    if(eventProperty.name=='eventEmitter' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    for(let i=0;i<eventProperty?.children?.length;i++)
    {
      let temp:any=SourceIdFilter(eventProperty?.children[i],matchingSequence)
      if(temp.length)
      {
        ans.push(eventProperty?.children[i].id);
        id=id+"|"+eventProperty?.children[i].id;
        ans.push(...temp);
      }
    }
    return ans;
  }

  const handleClick=async(showModal: boolean = true)=>{
  }
  const handleAssetPageReady = () => {
    setAssetDataReady(true);
    setIsProcessing(false);
  }
  let itsHaveSaveSessionData:any= false

    useEffect(() => {
    let forGetFormDataPointedData = {
      };
      handleMapper(forGetFormDataPointedData);

  }, [emp_v1?.quickactions?.downloadreportcard,quickactions78d4fProps?.dynamicActionRule?.downloadreportcard,])

  
  if (downloadreportcard8843c?.isHidden) {
    return <></>
  }

  return (
    <div
      style={{gridColumn: '12 / 16',gridRow: '6 / 20', gap:'', height: '100%', overflow: 'auto'}} 
 >
        {showFlag && <Button 
          ref={buttonRef}
          className=""
          onClick={handleClick}
          view='action'
          disabled= {downloadreportcard8843c?.isDisabled ? true : false}
          pin='circle-circle'
          contentAlign={"center"}
        >
          {keyset("Download Report Card")}
        </Button>}
      </div>
    
  )
}



 







    

function objectToQueryString(obj: any) {
}
 

function Buttoncontactadvisor84c01({ lockedData,setLockedData,primaryTableData, setPrimaryTableData,checkToAdd,setCheckToAdd,refetch,setRefetch,encryptionFlagCompData}: { lockedData:any,setLockedData:any,checkToAdd:any,setCheckToAdd:any,refetch:any,setRefetch:any,primaryTableData:any,setPrimaryTableData:any,encryptionFlagCompData:any,}){
  const [globalState, setGlobalState] = React.useState<any>({});
  const [validateRefetch, setValidateRefetch] = React.useState<boolean>(false);
  const [accessProfile, setAccessProfile] = React.useState<any[]>([]);
  const [refresh, setRefresh] = React.useState<boolean>(false);
  const [currentToken, setCurrentToken ] = React.useState<any>({});
  const [memoryVariables, setMemoryVariables] = React.useState<any>({});
  const [eventEmitterData, setEventEmitterData] = React.useState<any>(null);
  let code:string = "";
  let rule:string = "";
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [paginationData, setPaginationData] = React.useState({
    page: 0,
    pageSize: 0,
    total: 0,
  })
  const validationResolverRef = useRef<((value: any) => void) | null>(null);
  const savedData=useRef<Record<string, any>>({})
  const validateRef = useRef<any>(null);
  const keyset:any=i18n.keyset("language");
  const confirmMsgFlag: boolean = false; 
  const toast : Function = useInfoMsg();
  let dfKey: string | any;
  const [showFlag, setShowFlag] = React.useState<boolean>(true);
  const lockMode:any = lockedData?.lockMode;
  const [loading, setLoading] = useState<boolean>(false);
  const routes : AppRouterInstance = useRouter();
  const encryptionFlagCont: boolean = encryptionFlagCompData.flag || false;
  let encryptionDpd: string = "";
  encryptionDpd = encryptionDpd !=='' ? encryptionDpd: encryptionFlagCompData.dpd;
  let encryptionMethod: string = "";
  encryptionMethod  = encryptionMethod !=='' ? encryptionMethod: encryptionFlagCompData.method;
  let actionLockData :any = {"lockMode":"","name":"","ttl":""}
  const [gridPosition, setGridPosition] = useState<any>({ gridColumn: '1 / 3', gridRow: '1 / 12' });
  const [hiddenModalForTrigger, setHiddenModalForTrigger] = React.useState<boolean>(false);  
  //showComponentAsPopup || showArtifactAsModal
  const [assetDataReady, setAssetDataReady] = React.useState<boolean>(false); 
 /////////////
   //another screen

  const [headergroup08b83, setheadergroup08b83] = React.useState<any>({});
  const [headergroup08b83Props, setheadergroup08b83Props] = React.useState<any>({});
  const [kpigroup83653, setkpigroup83653] = React.useState<any>({});
  const [kpigroup83653Props, setkpigroup83653Props] = React.useState<any>({});
  const [chartsgroup13401, setchartsgroup13401] = React.useState<any>({});
  const [chartsgroup13401Props, setchartsgroup13401Props] = React.useState<any>({});
  const [coursestable836b2, setcoursestable836b2] = React.useState<any>({});
  const [coursestable836b2Props, setcoursestable836b2Props] = React.useState<any>({});
  const [activitygroup4601e, setactivitygroup4601e] = React.useState<any>({});
  const [activitygroup4601eProps, setactivitygroup4601eProps] = React.useState<any>({});
  const [quickactions78d4f, setquickactions78d4f] = React.useState<any>({});
  const [quickactions78d4fProps, setquickactions78d4fProps] = React.useState<any>({});
  const [viewtimetableb19bc, setviewtimetableb19bc] = React.useState<any>({});
  const [submitassignment1c81d, setsubmitassignment1c81d] = React.useState<any>({});
  const [downloadreportcard8843c, setdownloadreportcard8843c] = React.useState<any>({});
  const [contactadvisor84c01, setcontactadvisor84c01] = React.useState<any>({});
  //////////////
  // DocumentUploader marks new files uploadPending = true; after upload it is set to false and the key kept in file.uploadedKey
  // so every button sharing the file reuses the key instead of uploading again.
  const getUploadedKey = (files: any[]) =>
    files.length && files.every((f: any) => f?.uploadPending === false && f?.uploadedKey !== undefined) ? files[0].uploadedKey : undefined;
  const markUploaded = (files: any[], key: any) => files.forEach((f: any) => { if (f) { f.uploadPending = false; f.uploadedKey = key; } });
  const pendingAutoSearch = useRef(false);
  const preloadDone = useRef(false);
  // keep update group state in ref to access latest state value
  const quickactions78d4fRef = useRef(quickactions78d4f);
  useEffect(() => {
    quickactions78d4fRef.current = quickactions78d4f;
    if (!pendingAutoSearch.current) return;
      pendingAutoSearch.current = false;
      handleClick(false);
  }, [quickactions78d4f]);
  
  //group props in ref to access latest props value
  const quickactions78d4fPropsRef = useRef(quickactions78d4fProps);
  useEffect(() => {
    quickactions78d4fPropsRef.current = quickactions78d4fProps;
  }, [quickactions78d4fProps]);

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  let customCode:any;
  const handleCustomCode=async () => {
    if (code != '') {
      let codeStates: any = {};
        codeStates['headergroup'] = headergroup08b83,
        codeStates['setheadergroup'] = setheadergroup08b83,
        codeStates['headergroup08b83'] = headergroup08b83Props,
        codeStates['setheadergroup08b83'] = setheadergroup08b83Props,
        codeStates['kpigroup'] = kpigroup83653,
        codeStates['setkpigroup'] = setkpigroup83653,
        codeStates['kpigroup83653'] = kpigroup83653Props,
        codeStates['setkpigroup83653'] = setkpigroup83653Props,
        codeStates['chartsgroup'] = chartsgroup13401,
        codeStates['setchartsgroup'] = setchartsgroup13401,
        codeStates['chartsgroup13401'] = chartsgroup13401Props,
        codeStates['setchartsgroup13401'] = setchartsgroup13401Props,
        codeStates['coursestable'] = coursestable836b2,
        codeStates['setcoursestable'] = setcoursestable836b2,
        codeStates['coursestable836b2'] = coursestable836b2Props,
        codeStates['setcoursestable836b2'] = setcoursestable836b2Props,
        codeStates['activitygroup'] = activitygroup4601e,
        codeStates['setactivitygroup'] = setactivitygroup4601e,
        codeStates['activitygroup4601e'] = activitygroup4601eProps,
        codeStates['setactivitygroup4601e'] = setactivitygroup4601eProps,
        codeStates['quickactions'] = quickactions78d4f,
        codeStates['setquickactions'] = setquickactions78d4f,
        codeStates['quickactions78d4f'] = quickactions78d4fProps,
        codeStates['setquickactions78d4f'] = setquickactions78d4fProps,
        codeStates['viewtimetable'] = viewtimetableb19bc,
        codeStates['setviewtimetable'] = setviewtimetableb19bc,
        codeStates['submitassignment'] = submitassignment1c81d,
        codeStates['setsubmitassignment'] = setsubmitassignment1c81d,
        codeStates['downloadreportcard'] = downloadreportcard8843c,
        codeStates['setdownloadreportcard'] = setdownloadreportcard8843c,
        codeStates['contactadvisor'] = contactadvisor84c01,
        codeStates['setcontactadvisor'] = setcontactadvisor84c01,
      codeStates['response']  = savedData.current;
      customCode = codeExecution(code,codeStates);
      return customCode;
    }
  }
  const {emp_v1, setemp_v1} = React.useState<any>({});
  const handleMapper=async (data?:any) => {
    try{     
      data = {...quickactions78d4fRef.current,...data};
      let parentRowSpan = 23;
      if(rule?.nodes?.length > 0){
        let schemaFlag:any = evaluateDecisionTable(rule?.nodes,{},{...decodedTokenObj,session:decodedTokenObj,...data,...memoryVariables});
      // schemaFlag =schemaFlag.output;
      let order:number = Number(schemaFlag.order);

      // Update grid position based on order number
      if (order && typeof order === 'number') {
        const position:any = getGridPositionFromOrder(order,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      } else if( "start" in schemaFlag && "end" in schemaFlag)
      {
        const position : any = getGridPositionFromOrder(schemaFlag,parentRowSpan);
        setGridPosition(position);
        setStyleSate({gridColumn: position.gridColumn, gridRow: position.gridRow, gap:'12px', height: '100%', overflow: 'auto', pointerEvents: schemaFlag.output ? 'auto' : 'none'})
      }
      else{
        setStyleSate({ pointerEvents: 'auto'})
      } 

      if (schemaFlag.output !== "true") {
        setShowFlag(false);
      }else{
        setShowFlag(true)
      }
    }else if(quickactions78d4fProps?.isHaveRule==true){
      if("contactadvisor" in quickactions78d4fProps?.dynamicActionRule){
        setShowFlag(true)
        setStyleSate({...getGridPositionFromOrder(quickactions78d4fProps?.dynamicActionRule?.contactadvisor,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }
      else
      {
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});   
      }
    }
    else {
      if("contactadvisor" in emp_v1?.quickactions && emp_v1?.quickactions["contactadvisor"]?.itsHaveArtifact== true)
      {
        setShowFlag(emp_v1?.quickactions["contactadvisor"]?.show||false)
        setStyleSate({...getGridPositionFromOrder(emp_v1?.quickactions?.contactadvisor?.order,parentRowSpan)||{}, gap:'12px', height: '100%', overflow: 'auto'})
      }else{
        setShowFlag(false);
        setStyleSate({ pointerEvents: 'auto'});
      }
    }
    }catch(err){
      console.log(err)
    }
  }


  function SourceIdFilter(eventProperty:any,matchingSequence?:string){
    let ans : any[] = [];
    let id : string = "";
    if(eventProperty.name=='saveHandler' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    if(eventProperty.name=='eventEmitter' && eventProperty.sequence == matchingSequence)
    {
      return [eventProperty.id];
    }
    for(let i=0;i<eventProperty?.children?.length;i++)
    {
      let temp:any=SourceIdFilter(eventProperty?.children[i],matchingSequence)
      if(temp.length)
      {
        ans.push(eventProperty?.children[i].id);
        id=id+"|"+eventProperty?.children[i].id;
        ans.push(...temp);
      }
    }
    return ans;
  }

  const handleClick=async(showModal: boolean = true)=>{
  }
  const handleAssetPageReady = () => {
    setAssetDataReady(true);
    setIsProcessing(false);
  }
  let itsHaveSaveSessionData:any= false

    useEffect(() => {
    let forGetFormDataPointedData = {
      };
      handleMapper(forGetFormDataPointedData);

  }, [emp_v1?.quickactions?.contactadvisor,quickactions78d4fProps?.dynamicActionRule?.contactadvisor,])

  
  if (contactadvisor84c01?.isHidden) {
    return <></>
  }

  return (
    <div
      style={{gridColumn: '17 / 21',gridRow: '6 / 20', gap:'', height: '100%', overflow: 'auto'}} 
 >
        {showFlag && <Button 
          ref={buttonRef}
          className=""
          onClick={handleClick}
          view='action'
          disabled= {contactadvisor84c01?.isDisabled ? true : false}
          pin='circle-circle'
          contentAlign={"center"}
        >
          {keyset("Contact Advisor")}
        </Button>}
      </div>
    
  )
}




 }
`