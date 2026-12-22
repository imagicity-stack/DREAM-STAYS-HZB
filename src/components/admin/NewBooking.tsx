"use client";
import Link from "next/link";
import type { Enquiry } from "@/lib/types";
import { BookingForm, fromEnquiry } from "./BookingForm";
import { Page, State, useApi } from "./ui";

export function NewBooking({ enquiryId }: { enquiryId?: string }) {
  const { data, error, loading, reload } = useApi<{ items: Enquiry[] }>(enquiryId ? `/api/admin/enquiries?id=${enquiryId}` : null);
  const enquiry = data?.items[0];
  return (
    <Page title={enquiryId ? "Convert enquiry" : "New booking"} intro={enquiry ? `From enquiry ${enquiry.reference}. Check the details with the guest before you save.` : undefined}>
      <div className="max-w-3xl">
        {!enquiryId ? <BookingForm /> : enquiry?.bookingId ? <p className="bg-white p-5">This enquiry is already booking <Link className="underline" href={`/admin/bookings/${enquiry.bookingId}`}>{enquiry.bookingId}</Link>.</p>
          : enquiry ? <BookingForm initial={fromEnquiry(enquiry)} /> : <State loading={loading} error={error || (data ? "That enquiry could not be found." : "")} retry={reload} />}
      </div>
    </Page>
  );
}
