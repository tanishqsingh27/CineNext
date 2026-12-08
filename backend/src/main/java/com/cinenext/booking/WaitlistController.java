package com.cinenext.booking;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import java.util.List;

@RestController @RequestMapping("/api/v1")
public class WaitlistController {
    private final BookingService service;
    public WaitlistController(BookingService service){this.service=service;}
    @PostMapping("/showtimes/{id}/waitlist") public BookingService.WaitView join(@AuthenticationPrincipal Jwt user,@PathVariable String id){return service.joinQueue(user.getSubject(),id);}
    @GetMapping("/waitlist") public List<BookingService.WaitView> list(@AuthenticationPrincipal Jwt user){return service.queueHistory(user.getSubject());}
    @DeleteMapping("/waitlist/{id}") public void leave(@AuthenticationPrincipal Jwt user,@PathVariable String id){service.leaveQueue(user.getSubject(),id);}
}
