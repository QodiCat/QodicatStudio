import {EditorView,Decoration,WidgetType,keymap,placeholder} from "@codemirror/view";
import {StateField,StateEffect} from "@codemirror/state";
import {history,historyKeymap,defaultKeymap} from "@codemirror/commands";
import {parser,GFM} from "@lezer/markdown";

const syntax = parser.configure(GFM);
const focusChanged = StateEffect.define();
export function create(parent, field, renderFragment, loadImages, pasteFiles) {
  let focused = false, tree;
  class Fragment extends WidgetType {
    constructor(text, block) {super();this.text=text;this.block=block}
    eq(other){return this.text===other.text && this.block===other.block}
    toDOM(view){
      const el=document.createElement(this.block?"div":"span");
      el.className="md-fragment";
      el.innerHTML=renderFragment(this.text,this.block);
      el.addEventListener("mousedown",e=>{
        if(e.target.closest("a"))return;
        e.preventDefault();
        const anchor=view.posAtDOM(el);
        view.dispatch({selection:{anchor}});
        view.focus();
      });
      for(const img of el.querySelectorAll("img"))img.onload=()=>view.requestMeasure();
      loadImages(el);
      return el;
    }
    destroy(el){
      for(const img of el.querySelectorAll("img[data-local]"))if(img.src)URL.revokeObjectURL(img.src);
    }
  }
  function decorate(state,reparse){
    const {doc}=state, marks=[];
    if(reparse)tree=syntax.parse(doc.toString());
    const line=doc.lineAt(state.selection.main.head);
    tree.iterate({enter(node){
      const {name,from,to}=node;
      if(to<=from)return;
      const active=focused && from<=line.to && to>=line.from;
      const mark=(cls,tagName="span")=>marks.push(Decoration.mark({class:cls,tagName}).range(from,to));
      const hide=()=>marks.push(Decoration.replace({}).range(from,to));
      const lineStyle=cls=>marks.push(Decoration.line({class:cls}).range(doc.lineAt(from).from));
      if(name.startsWith("ATXHeading")||name.startsWith("SetextHeading"))lineStyle("live-heading h"+name.slice(-1));
      if(["Image","Link","Table","HorizontalRule","FencedCode","CodeBlock","BulletList","OrderedList","Blockquote"].includes(name)&&!active){
        const block=!["Image","Link"].includes(name);
        if(!block||(doc.lineAt(from).from===from&&doc.lineAt(to).to===to)){
          marks.push(Decoration.replace({widget:new Fragment(doc.sliceString(from,to),block),block}).range(from,to));
          return false;
        }
      }
      if(name==="StrongEmphasis")mark("live-bold","strong");
      if(name==="Emphasis")mark("live-italic");
      if(name==="Strikethrough")mark("live-strike");
      if(name==="InlineCode"||name==="CodeText")mark("live-code");
      if(name==="Link"||name==="Image")mark("live-link");
      if(name==="QuoteMark")lineStyle("live-quote");
      if(["EmphasisMark","HeaderMark","StrikethroughMark","CodeMark"].includes(name)){
        if(active)mark("live-token");
        else hide();
      }
    }});
    return Decoration.set(marks,true);
  }
  const rich=StateField.define({
    create:state=>decorate(state,true),
    update(value,tr){
      return tr.docChanged||tr.selection||tr.effects.some(e=>e.is(focusChanged))?decorate(tr.state,tr.docChanged):value;
    },
    provide:f=>EditorView.decorations.from(f)
  });
  const view=new EditorView({
    parent,doc:field.value,
    extensions:[rich,history(),keymap.of([...historyKeymap,...defaultKeymap]),EditorView.lineWrapping,
      placeholder("开始写作，支持 Markdown、粘贴或拖入图片…"),
      EditorView.contentAttributes.of({"aria-label":"正文",spellcheck:"false"}),
      EditorView.domEventHandlers({
        paste(event){if(event.clipboardData.files.length){event.preventDefault();event.stopPropagation();pasteFiles(event.clipboardData.files);return true}},
        drop(event){if(event.dataTransfer.files.length){event.preventDefault();event.stopPropagation();pasteFiles(event.dataTransfer.files);return true}}
      }),
      EditorView.updateListener.of(update=>{
        if(update.focusChanged){
          focused=update.view.hasFocus;
          queueMicrotask(()=>{if(parent.isConnected)update.view.dispatch({effects:focusChanged.of(focused)})});
        }
        if(update.docChanged)field.value=update.state.doc.toString();
        if(update.docChanged||update.selectionSet){
          const {from,to}=update.state.selection.main;
          field.setSelectionRange(from,to);
          if(update.docChanged)field.dispatchEvent(new Event("input",{bubbles:true}));
        }
      })
    ]
  });
  field.setSelectionRange(0,0);
  return {
    destroy:()=>view.destroy(),
    insert(text,from,to,start=from+text.length,end=start){
      view.dispatch({changes:{from,to,insert:text},selection:{anchor:start,head:end},scrollIntoView:true});
      view.focus();
    }
  };
}
