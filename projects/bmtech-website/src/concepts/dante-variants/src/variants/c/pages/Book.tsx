import { FaqBlock, FirstConversation } from "../../../shared-ui";
import { DataNote } from "../DataNote";
import { PATH_FAQ_IDS } from "../../../content/conversation";
import { Intake } from "../components/Intake";
import { useTitle } from "../useTitle";

export default function Book() {
  useTitle("Book a call | BMTech");
  return (
    <main id="main" className="c-main">
      <div className="c-wrap c-book">
        <div className="c-book__answers">
          <FaqBlock ids={PATH_FAQ_IDS} heading="Before you book" className="c-faqb" itemClassName="c-faqb__item" qClassName="c-faqb__q" aClassName="c-faqb__a" />
          <DataNote className="c-note" />
        </div>
        <div>
          <FirstConversation className="c-note" />
          <Intake />
        </div>
      </div>
    </main>
  );
}
